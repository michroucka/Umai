import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { devices, recipes, shareImports } from "@/db/schema";
import type { ImportedRecipe, ImportResult } from "@/lib/import/claude-import";
import type { MediaTools } from "@/lib/share/media-tools";
import type { ShareImportDeps } from "@/lib/share/process-share-import";
import { enqueueShareImport } from "@/lib/share/share-imports";
import {
    recoverInterruptedShareImportsAndNotify,
    removeLeftoverShareDirs,
    runShareImportTick,
} from "@/lib/share/share-worker";

const recipe: ImportedRecipe = {
    name: "Guacamole",
    description: null,
    portions: 2,
    prepTimeMinutes: 10,
    imageUrl: null,
    ingredients: [{ name: "Avokádo", amount: 2, amountMax: null, unit: "ks", note: null }],
    steps: ["Rozmačkejte {2} avokáda."],
    tags: [],
    noRecipeReason: null,
};

function fakeDeps(overrides: Partial<ShareImportDeps> = {}): ShareImportDeps {
    return {
        media: {} as MediaTools,
        transcribe: null,
        requestRecipe: vi.fn(async (): Promise<ImportResult> => ({ ok: true, recipe })),
        fetchSource: vi.fn(async () => "Text stránky s receptem"),
        saveRecipe: vi.fn(async () => 42),
        downloadImage: vi.fn(async () => null),
        listTags: vi.fn(async () => []),
        ...overrides,
    };
}

beforeEach(async () => {
    await db.delete(shareImports);
    await db.delete(recipes);
    await db.delete(devices);
});

async function queueJob(url = "https://example.com/recept") {
    const [device] = await db
        .insert(devices)
        .values({ name: "Pixel 8", tokenHash: `hash-${Math.random()}` })
        .returning();
    const result = await enqueueShareImport(device.id, new URL(url));
    if (result.kind === "duplicate") throw new Error("unexpected duplicate");
    return { deviceId: device.id, jobId: result.id };
}

async function readJob(id: number) {
    const [row] = await db.select().from(shareImports).where(eq(shareImports.id, id));
    return row;
}

describe("runShareImportTick", () => {
    it("completes the job and notifies with the recipe link", async () => {
        const { deviceId, jobId } = await queueJob();
        const notify = vi.fn(async () => {});
        const [saved] = await db.insert(recipes).values({ name: "Guacamole", portions: 2 }).returning();

        const ran = await runShareImportTick(fakeDeps({ saveRecipe: vi.fn(async () => saved.id) }), notify);

        expect(ran).toBe(true);
        expect(await readJob(jobId)).toMatchObject({ status: "done", recipeId: saved.id, error: null });
        expect(notify).toHaveBeenCalledWith(deviceId, {
            title: "Recept uložen: Guacamole",
            body: "Klepni a zkontroluj ho.",
            url: `/recipes/${saved.id}`,
            tag: `share-${jobId}`,
        });
    });

    it("fails the job and notifies with the reason", async () => {
        const { deviceId, jobId } = await queueJob();
        const notify = vi.fn(async () => {});
        const deps = fakeDeps({
            requestRecipe: vi.fn(async (): Promise<ImportResult> => ({ ok: false, error: "Na stránce není recept." })),
        });

        await runShareImportTick(deps, notify);

        expect(await readJob(jobId)).toMatchObject({ status: "failed", error: "Na stránce není recept." });
        expect(notify).toHaveBeenCalledWith(deviceId, {
            title: "Recept se nepodařilo uložit: Na stránce není recept.",
            body: "https://example.com/recept",
            url: "/settings/share",
            tag: `share-${jobId}`,
        });
    });

    it("an unexpected exception fails the job with Něco se pokazilo.", async () => {
        const { jobId } = await queueJob();
        const notify = vi.fn(async () => {});
        const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
        const deps = fakeDeps({
            saveRecipe: vi.fn(async () => {
                throw new Error("disk full");
            }),
        });

        await runShareImportTick(deps, notify);

        expect(await readJob(jobId)).toMatchObject({ status: "failed", error: "Něco se pokazilo." });
        expect(notify).toHaveBeenCalledWith(
            expect.any(Number),
            expect.objectContaining({ title: "Recept se nepodařilo uložit: Něco se pokazilo." }),
        );
        expect(consoleError).toHaveBeenCalled();
        consoleError.mockRestore();
    });

    it("a URL saved meanwhile completes the job with that recipe without asking Claude", async () => {
        const { deviceId, jobId } = await queueJob();
        const [saved] = await db
            .insert(recipes)
            .values({ name: "Guacamole", portions: 2, sourceUrl: "https://example.com/recept" })
            .returning();
        const notify = vi.fn(async () => {});
        const deps = fakeDeps();

        const ran = await runShareImportTick(deps, notify);

        expect(ran).toBe(true);
        expect(await readJob(jobId)).toMatchObject({ status: "done", recipeId: saved.id, error: null });
        expect(notify).toHaveBeenCalledWith(deviceId, {
            title: "Už uloženo: Guacamole",
            body: "",
            url: `/recipes/${saved.id}`,
            tag: `share-duplicate-${saved.id}`,
        });
        expect(deps.requestRecipe).not.toHaveBeenCalled();
        expect(deps.fetchSource).not.toHaveBeenCalled();
        expect(deps.saveRecipe).not.toHaveBeenCalled();
    });

    it("returns false when nothing is queued", async () => {
        const notify = vi.fn(async () => {});

        expect(await runShareImportTick(fakeDeps(), notify)).toBe(false);
        expect(notify).not.toHaveBeenCalled();
    });
});

describe("recoverInterruptedShareImportsAndNotify", () => {
    it("sends the failure push for each job interrupted twice", async () => {
        const { deviceId, jobId } = await queueJob();
        await db.update(shareImports).set({ status: "processing", attempts: 2 }).where(eq(shareImports.id, jobId));
        const notify = vi.fn(async () => {});

        await recoverInterruptedShareImportsAndNotify(notify);

        expect(await readJob(jobId)).toMatchObject({ status: "failed", error: "Zpracování bylo přerušeno." });
        expect(notify).toHaveBeenCalledTimes(1);
        expect(notify).toHaveBeenCalledWith(deviceId, {
            title: "Recept se nepodařilo uložit: Zpracování bylo přerušeno.",
            body: "https://example.com/recept",
            url: "/settings/share",
            tag: `share-${jobId}`,
        });
    });

    it("does not notify a job that is only requeued", async () => {
        const { jobId } = await queueJob();
        await db.update(shareImports).set({ status: "processing", attempts: 1 }).where(eq(shareImports.id, jobId));
        const notify = vi.fn(async () => {});

        await recoverInterruptedShareImportsAndNotify(notify);

        expect(await readJob(jobId)).toMatchObject({ status: "queued" });
        expect(notify).not.toHaveBeenCalled();
    });
});

describe("removeLeftoverShareDirs", () => {
    let root: string;

    beforeEach(async () => {
        root = await mkdtemp(join(tmpdir(), "umai-worker-test-"));
    });

    afterEach(async () => {
        await rm(root, { recursive: true, force: true });
    });

    it("removes only umai-share-* folders", async () => {
        await mkdtemp(join(root, "umai-share-"));
        await mkdtemp(join(root, "umai-share-"));
        await mkdtemp(join(root, "other-"));

        await removeLeftoverShareDirs(root);

        const left = await readdir(root);
        expect(left).toHaveLength(1);
        expect(left[0]).toMatch(/^other-/);
    });
});
