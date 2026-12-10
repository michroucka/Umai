import { describe, expect, it } from "vitest";
import { parseUrl } from "@/lib/import/parse-url";

describe("parseUrl", () => {
    it("accepts http and https URLs", () => {
        expect(parseUrl("https://www.recepty.cz/recept/svickova")?.hostname).toBe("www.recepty.cz");
        expect(parseUrl("http://example.com")?.protocol).toBe("http:");
    });

    it("rejects other protocols", () => {
        expect(parseUrl("ftp://example.com/recept.txt")).toBeNull();
        expect(parseUrl("javascript:alert(1)")).toBeNull();
    });

    it("treats text with whitespace as a pasted recipe, not a URL", () => {
        expect(parseUrl("https://example.com a pak text receptu")).toBeNull();
        expect(parseUrl("Svíčková na smetaně")).toBeNull();
    });
});
