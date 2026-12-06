import { afterEach, describe, expect, it, vi } from "vitest";
import { getVapidConfig } from "@/lib/push/vapid";

afterEach(() => {
    vi.unstubAllEnvs();
});

function stubAllVapidEnv() {
    vi.stubEnv("VAPID_SUBJECT", "mailto:me@example.com");
    vi.stubEnv("VAPID_PUBLIC_KEY", "public");
    vi.stubEnv("VAPID_PRIVATE_KEY", "private");
}

describe("getVapidConfig", () => {
    it("returns the configured keys", () => {
        stubAllVapidEnv();

        expect(getVapidConfig()).toEqual({
            subject: "mailto:me@example.com",
            publicKey: "public",
            privateKey: "private",
        });
    });

    it("returns null when a key is missing", () => {
        stubAllVapidEnv();
        vi.stubEnv("VAPID_PRIVATE_KEY", "");

        expect(getVapidConfig()).toBeNull();
    });
});
