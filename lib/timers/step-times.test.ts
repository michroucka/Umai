import { describe, expect, it } from "vitest";
import { splitStepTimes } from "./step-times";

function times(text: string) {
    return splitStepTimes(text).filter((part) => part.type === "time");
}

describe("splitStepTimes", () => {
    it("splits text around a time", () => {
        expect(splitStepTimes("Duš 15 min.")).toEqual([
            { type: "text", value: "Duš " },
            { type: "time", value: "15 min", durationMs: 900_000 },
            { type: "text", value: "." },
        ]);
    });

    it.each([
        ["15 minut", 900_000],
        ["1 minutu", 60_000],
        ["3 minuty", 180_000],
        ["2 h", 7_200_000],
        ["2 hod", 7_200_000],
        ["1 hodinu", 3_600_000],
        ["2 hodiny", 7_200_000],
        ["30 s", 30_000],
        ["30 sek", 30_000],
        ["90 sekund", 90_000],
        ["15min", 900_000],
        ["15 MIN", 900_000],
    ])("recognizes %s", (text, durationMs) => {
        expect(times(text)).toEqual([{ type: "time", value: text, durationMs }]);
    });

    it.each(["2,5 h", "2.5 h"])("reads the decimal in %s", (text) => {
        expect(times(text)).toEqual([{ type: "time", value: text, durationMs: 9_000_000 }]);
    });

    it("joins a compound time into one", () => {
        expect(times("Vejce vař 6 min 30 s, zchlaď")).toEqual([
            { type: "time", value: "6 min 30 s", durationMs: 390_000 },
        ]);
        expect(times("1 h 30 min")).toEqual([{ type: "time", value: "1 h 30 min", durationMs: 5_400_000 }]);
    });

    it("does not join a chunk with a larger unit", () => {
        expect(times("5 min 2 h")).toHaveLength(2);
    });

    it.each(["10–12 min", "10 - 12 min"])("covers the whole range in %s with the first number", (text) => {
        expect(times(text)).toEqual([{ type: "time", value: text, durationMs: 600_000 }]);
    });

    it.each(["5 hrnků", "3 sklenice", "hodně soli", "200 °C", "Krok 15", "min"])("ignores %s", (text) => {
        expect(times(text)).toEqual([]);
    });

    it("finds several times", () => {
        expect(times("Peč 5 min, obrať a peč dalších 5 min.")).toHaveLength(2);
    });

    it.each([
        "Duš 15 min.",
        "Vejce vař 6 min 30 s, zchlaď",
        "10 - 12 min",
        "Peč 5 min, obrať a peč dalších 5 min.",
        "5 hrnků",
        "",
    ])("keeps every character of %j", (text) => {
        const parts = splitStepTimes(text);
        expect(parts.map((part) => part.value).join("")).toBe(text);
        expect(parts.every((part) => part.value !== "")).toBe(true);
    });

    it("keeps a time of exactly 24 h", () => {
        expect(times("marinuj 24 h")).toEqual([{ type: "time", value: "24 h", durationMs: 86_400_000 }]);
    });

    it.each(["marinuj 48 h", "počkej 0 min", "vař 0–1 min", "dej 1/2 h", "dej 1 1/2 hodiny"])(
        "leaves %s as plain text",
        (text) => {
            expect(times(text)).toEqual([]);
            expect(splitStepTimes(text)).toEqual([{ type: "text", value: text }]);
        },
    );
});
