import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { cookies } from "next/headers";
import { db } from "@/db";
import { devices, pairingCodes } from "@/db/schema";
import { createPairingCode, redeemPairingCode } from "@/lib/auth/devices";
import { DEVICE_COOKIE_NAME } from "@/lib/auth/session";
import { readOrCreateThumbnail } from "@/lib/uploads/thumbnails";
import { GET } from "@/app/uploads/thumbs/[filename]/route";

vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("next/navigation", () => ({
    redirect: vi.fn((url: string) => {
        throw new Error(`NEXT_REDIRECT ${url}`);
    }),
}));
vi.mock("@/lib/uploads/thumbnails", () => ({ readOrCreateThumbnail: vi.fn() }));

const UPLOADS_DIR = path.join(process.cwd(), "public", "uploads");
const EXISTING_UPLOAD = "gulas.jpg";

let cookieJar: Map<string, string>;

beforeEach(async () => {
    await db.delete(devices);
    await db.delete(pairingCodes);

    cookieJar = new Map();
    vi.mocked(cookies).mockResolvedValue({
        get: (name: string) => (cookieJar.has(name) ? { name, value: cookieJar.get(name)! } : undefined),
        set: vi.fn(),
    } as unknown as Awaited<ReturnType<typeof cookies>>);

    vi.mocked(readOrCreateThumbnail).mockReset();
    vi.mocked(readOrCreateThumbnail).mockImplementation(async (originalPath) => {
        if (originalPath === path.join(UPLOADS_DIR, EXISTING_UPLOAD)) {
            return { body: Buffer.from("webp-thumbnail"), contentType: "image/webp" };
        }
        throw Object.assign(new Error(`ENOENT: ${originalPath}`), { code: "ENOENT" });
    });
});

async function signIn() {
    const { code } = await createPairingCode();
    const paired = await redeemPairingCode(code, "Pixel 8");
    if (!paired) throw new Error("pairing failed");
    cookieJar.set(DEVICE_COOKIE_NAME, paired.token);
}

function getThumbnail(filename: string) {
    return GET(new Request(`https://umai.test/uploads/thumbs/${encodeURIComponent(filename)}`), {
        params: Promise.resolve({ filename }),
    });
}

describe("GET /uploads/thumbs/[filename] for a paired device", () => {
    beforeEach(signIn);

    it("serves the thumbnail of an upload, cached for good", async () => {
        const response = await getThumbnail(EXISTING_UPLOAD);

        expect(response.status).toBe(200);
        expect(response.headers.get("Content-Type")).toBe("image/webp");
        expect(response.headers.get("Cache-Control")).toBe("private, max-age=31536000, immutable");
        expect(await response.text()).toBe("webp-thumbnail");
    });

    it("returns 404 for a missing upload", async () => {
        const response = await getThumbnail("neexistuje.jpg");
        expect(response.status).toBe(404);
    });

    it.each(["../package.json", "../../.env", "obrazek/../../../.env", "..", "."])(
        "refuses to leave the uploads folder for %s",
        async (filename) => {
            const response = await getThumbnail(filename);

            expect([400, 404]).toContain(response.status);
            for (const [originalPath] of vi.mocked(readOrCreateThumbnail).mock.calls) {
                expect(originalPath.startsWith(UPLOADS_DIR + path.sep)).toBe(true);
            }
        },
    );
});

describe("GET /uploads/thumbs/[filename] without a paired device", () => {
    it("does not serve the thumbnail", async () => {
        const result = await getThumbnail(EXISTING_UPLOAD).catch((error: unknown) => error);

        if (result instanceof Response) {
            expect(result.status).toBe(401);
        } else {
            expect(String(result)).toContain("NEXT_REDIRECT /pair");
        }
        expect(readOrCreateThumbnail).not.toHaveBeenCalled();
    });
});
