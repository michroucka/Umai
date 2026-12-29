import { describe, expect, it } from "vitest";
import { longestWordWidth } from "@/lib/recipes/longest-word-width";

describe("longestWordWidth", () => {
    it("measures the widest word, not the whole name", () => {
        expect(longestWordWidth("Kuřecí curry s rýží")).toBe(longestWordWidth("Kuřecí"));
    });

    it("counts wide letters for more than narrow ones", () => {
        expect(longestWordWidth("mmm")).toBeGreaterThan(longestWordWidth("lil"));
    });

    it("measures the parts of a hyphenated word separately", () => {
        expect(longestWordWidth("Čokoládovo-pomerančový dort")).toBe(longestWordWidth("pomerančový"));
    });

    it("stays usable as a divisor for an empty name", () => {
        expect(longestWordWidth("")).toBe(1);
    });
});
