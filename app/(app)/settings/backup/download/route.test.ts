import { beforeEach, describe, expect, it, vi } from "vitest";
import { cookies } from "next/headers";
import { GET } from "@/app/(app)/settings/backup/download/route";
import { createPairingCode, redeemPairingCode } from "@/lib/auth/devices";
import { DEVICE_COOKIE_NAME } from "@/lib/auth/session";
import { parseBackup } from "@/lib/backup/backup-format";

vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("next/navigation", () => ({
    redirect: vi.fn((url: string) => {
        throw new Error(`NEXT_REDIRECT ${url}`);
    }),
}));

async function pairDevice(isAdmin: boolean) {
    const { code } = await createPairingCode({ isAdmin });
    const paired = await redeemPairingCode(code, "Kuchyně");
    if (!paired) throw new Error("pairing failed");
    vi.mocked(cookies).mockResolvedValue({
        get: (name: string) => (name === DEVICE_COOKIE_NAME ? { name, value: paired.token } : undefined),
        set: vi.fn(),
    } as unknown as Awaited<ReturnType<typeof cookies>>);
}

describe("GET /settings/backup/download", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("redirects a device that is not an admin", async () => {
        await pairDevice(false);

        await expect(GET()).rejects.toThrow("NEXT_REDIRECT");
    });

    it("sends the backup as a downloadable JSON file to an admin", async () => {
        await pairDevice(true);

        const response = await GET();

        expect(response.headers.get("Content-Type")).toBe("application/json; charset=utf-8");
        expect(response.headers.get("Content-Disposition")).toMatch(
            /^attachment; filename="umai-zaloha-\d{4}-\d{2}-\d{2}\.json"$/,
        );
        expect(response.headers.get("Cache-Control")).toBe("no-store");
        expect(parseBackup(await response.text())).not.toBeNull();
    });
});
