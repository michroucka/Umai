import { describe, expect, it } from "vitest";
import { formatLastCooked } from "@/lib/recipes/last-cooked";

const now = new Date("2026-12-06T10:00:00Z");

describe("formatLastCooked", () => {
    it("says today for the same day", () => {
        expect(formatLastCooked("2026-12-06T08:00:00Z", now)).toBe("Naposledy vařeno dnes");
    });

    it("uses Prague calendar days: 23:30 Prague the previous day is yesterday", () => {
        expect(formatLastCooked("2026-12-05T22:30:00Z", now)).toBe("Naposledy vařeno včera");
    });

    it("uses Prague calendar days: 00:30 Prague on the same day is today", () => {
        expect(formatLastCooked("2026-12-05T23:30:00Z", now)).toBe("Naposledy vařeno dnes");
    });

    it("counts days back", () => {
        expect(formatLastCooked("2026-12-03T10:00:00Z", now)).toBe("Naposledy vařeno před 3 dny");
        expect(formatLastCooked("2026-10-27T10:00:00Z", now)).toBe("Naposledy vařeno před 40 dny");
    });
});
