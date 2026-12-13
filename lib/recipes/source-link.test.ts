import { describe, expect, it } from "vitest";
import {
    describeSourceLink,
    isValidSourceUrlInput,
    parseSourceUrlField,
    shortSourceUrl,
} from "@/lib/recipes/source-link";

describe("parseSourceUrlField", () => {
    it("stores an http(s) link in the normalized share form", () => {
        expect(parseSourceUrlField(" https://www.recepty.cz/recept/svickova/?utm_source=x ")).toBe(
            "https://recepty.cz/recept/svickova",
        );
        expect(parseSourceUrlField("https://youtu.be/abc123?si=x")).toBe("https://www.youtube.com/watch?v=abc123");
    });

    it("turns an empty or missing field into null", () => {
        expect(parseSourceUrlField("")).toBeNull();
        expect(parseSourceUrlField("   ")).toBeNull();
        expect(parseSourceUrlField(null)).toBeNull();
    });

    it("refuses other protocols, plain text and overlong links", () => {
        expect(parseSourceUrlField("javascript:alert(1)")).toBeNull();
        expect(parseSourceUrlField("recepty.cz")).toBeNull();
        expect(parseSourceUrlField(`https://example.com/${"a".repeat(2048)}`)).toBeNull();
    });
});

describe("isValidSourceUrlInput", () => {
    it("accepts an empty field and http(s) links only", () => {
        expect(isValidSourceUrlInput("")).toBe(true);
        expect(isValidSourceUrlInput(" https://example.com/recept ")).toBe(true);
        expect(isValidSourceUrlInput("example.com")).toBe(false);
        expect(isValidSourceUrlInput("ftp://example.com")).toBe(false);
    });
});

describe("describeSourceLink", () => {
    it("names the known video sites", () => {
        expect(describeSourceLink("https://www.tiktok.com/@kuchar/video/1")).toEqual({
            kind: "tiktok",
            label: "TikTok",
            href: "https://www.tiktok.com/@kuchar/video/1",
        });
        expect(describeSourceLink("https://instagram.com/reel/x")?.label).toBe("Instagram");
        expect(describeSourceLink("https://www.youtube.com/watch?v=abc")?.label).toBe("YouTube");
        expect(describeSourceLink("https://fb.watch/abc")?.label).toBe("Facebook");
    });

    it("uses the web domain without www for other sites", () => {
        expect(describeSourceLink("https://www.recepty.cz/recept/svickova")).toMatchObject({
            kind: "web",
            label: "recepty.cz",
        });
    });

    it("shows nothing for a missing or unusable link", () => {
        expect(describeSourceLink(null)).toBeNull();
        expect(describeSourceLink("javascript:alert(1)")).toBeNull();
        expect(describeSourceLink("není odkaz")).toBeNull();
    });
});

describe("shortSourceUrl", () => {
    it("keeps the query that names a YouTube video and drops www", () => {
        expect(shortSourceUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("youtube.com/watch?v=dQw4w9WgXcQ");
    });

    it("shows a bare domain without a slash and cuts a long link", () => {
        expect(shortSourceUrl("https://recepty.cz/")).toBe("recepty.cz");
        const long = shortSourceUrl(`https://recepty.cz/recept/${"a".repeat(80)}`);
        expect(long).toHaveLength(48);
        expect(long.endsWith("…")).toBe(true);
    });
});
