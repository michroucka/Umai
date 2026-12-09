import { describe, expect, it } from "vitest";
import {
    formatCookedDay,
    formatLastCooked,
    formatPragueDate,
    startOfPragueDayDaysAgo,
} from "@/lib/recipes/last-cooked";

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

describe("startOfPragueDayDaysAgo", () => {
    it("starts the window at Prague midnight 6 days ago", () => {
        const today = new Date("2026-12-07T10:00:00Z");
        expect(startOfPragueDayDaysAgo(today, 6).toISOString()).toBe("2026-11-30T23:00:00.000Z");
    });

    it("handles the summer offset", () => {
        expect(startOfPragueDayDaysAgo(new Date("2026-07-10T10:00:00Z"), 0).toISOString()).toBe(
            "2026-07-09T22:00:00.000Z",
        );
    });

    it("uses the Prague date when UTC is still the previous day", () => {
        const lateEvening = new Date("2026-12-07T23:30:00Z");
        expect(startOfPragueDayDaysAgo(lateEvening, 0).toISOString()).toBe("2026-12-07T23:00:00.000Z");
    });

    it("keeps summer time for days before the autumn clock change", () => {
        const afterClockChange = new Date("2026-10-27T10:00:00Z");
        expect(startOfPragueDayDaysAgo(afterClockChange, 6).toISOString()).toBe("2026-10-20T22:00:00.000Z");
    });
});

describe("formatPragueDate", () => {
    it("writes the Prague date without leading zeros", () => {
        expect(formatPragueDate("2026-12-06T23:30:00.000Z")).toBe("7. 12. 2026");
        expect(formatPragueDate("2026-03-05T10:00:00.000Z")).toBe("5. 3. 2026");
    });
});

describe("formatCookedDay", () => {
    it("says dnes and včera by Prague calendar days", () => {
        expect(formatCookedDay("2026-12-05T23:30:00Z", now)).toBe("dnes");
        expect(formatCookedDay("2026-12-05T22:30:00Z", now)).toBe("včera");
    });

    it("shows day and month for older cooks this year", () => {
        expect(formatCookedDay("2026-11-12T10:00:00Z", now)).toBe("12. 11.");
    });

    it("adds the year for cooks from another year", () => {
        expect(formatCookedDay("2025-11-12T10:00:00Z", now)).toBe("12. 11. 2025");
    });
});
