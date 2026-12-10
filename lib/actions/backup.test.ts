import { beforeEach, describe, expect, it, vi } from "vitest";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { devices, pairingCodes, recipes } from "@/db/schema";
import { restoreBackupAction } from "@/lib/actions/backup";
import { createPairingCode, redeemPairingCode } from "@/lib/auth/devices";
import { DEVICE_COOKIE_NAME } from "@/lib/auth/session";

vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("next/navigation", () => ({
    redirect: vi.fn((url: string) => {
        throw new Error(`NEXT_REDIRECT ${url}`);
    }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

function mockDeviceCookie(token: string | undefined) {
    vi.mocked(cookies).mockResolvedValue({
        get: (name: string) => (name === DEVICE_COOKIE_NAME && token ? { name, value: token } : undefined),
        set: vi.fn(),
    } as unknown as Awaited<ReturnType<typeof cookies>>);
}

async function pairDevice({ isAdmin }: { isAdmin: boolean }) {
    const { code } = await createPairingCode({ isAdmin });
    const paired = await redeemPairingCode(code, "Kuchyně");
    if (!paired) throw new Error("pairing failed");
    mockDeviceCookie(paired.token);
}

function formWithFile(content: string) {
    const formData = new FormData();
    formData.set("file", new File([content], "zaloha.json", { type: "application/json" }));
    return formData;
}

const idle = { status: "idle" } as const;

const validBackup = JSON.stringify({
    version: 1,
    exportedAt: "2026-12-10T10:00:00.000Z",
    recipes: [
        {
            name: "Guacamole",
            description: null,
            date: null,
            prepTime: null,
            image: null,
            portions: 2,
            favorite: false,
            sourceUrl: null,
            needsReview: false,
            ingredients: [],
            steps: [],
            tags: [],
            cooks: [],
        },
    ],
});

beforeEach(async () => {
    await db.delete(recipes);
    await db.delete(devices);
    await db.delete(pairingCodes);
    vi.mocked(revalidatePath).mockClear();
});

describe("restoreBackupAction", () => {
    it("redirects a device that is not an admin and restores nothing", async () => {
        await pairDevice({ isAdmin: false });

        await expect(restoreBackupAction(idle, formWithFile(validBackup))).rejects.toThrow("NEXT_REDIRECT");

        expect(await db.select().from(recipes)).toHaveLength(0);
    });

    it("asks for a file when none is sent", async () => {
        await pairDevice({ isAdmin: true });

        const state = await restoreBackupAction(idle, new FormData());

        expect(state).toEqual({ status: "error", message: "Vyber soubor se zálohou." });
    });

    it("rejects a file that is not a backup", async () => {
        await pairDevice({ isAdmin: true });

        const state = await restoreBackupAction(idle, formWithFile("nope"));

        expect(state).toEqual({ status: "error", message: "Soubor není záloha Umai." });
        expect(revalidatePath).not.toHaveBeenCalled();
    });

    it("restores a valid backup, reports the counts and refreshes the list", async () => {
        await pairDevice({ isAdmin: true });

        const state = await restoreBackupAction(idle, formWithFile(validBackup));

        expect(state).toEqual({ status: "done", added: 1, skipped: 0 });
        expect(revalidatePath).toHaveBeenCalledWith("/");
    });
});
