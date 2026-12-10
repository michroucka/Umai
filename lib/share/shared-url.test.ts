import { describe, expect, it } from "vitest";
import { classifySharedUrl, extractSharedUrl, normalizeSourceUrl } from "./shared-url";

describe("extractSharedUrl", () => {
    it("finds the url in shared text and ignores trailing punctuation", () => {
        expect(extractSharedUrl("Koukni https://vm.tiktok.com/ZMabc/ !")?.href).toBe("https://vm.tiktok.com/ZMabc/");
        expect(extractSharedUrl("Mrkni (https://web.cz/r).")?.href).toBe("https://web.cz/r");
    });

    it("takes the first url", () => {
        expect(extractSharedUrl("http://a.cz/1 https://b.cz/2")?.href).toBe("http://a.cz/1");
    });

    it("returns null without an http(s) url", () => {
        expect(extractSharedUrl("bez odkazu")).toBeNull();
        expect(extractSharedUrl("ftp://x")).toBeNull();
    });
});

describe("classifySharedUrl", () => {
    it.each([
        ["https://www.instagram.com/reel/x", "instagram"],
        ["https://vm.tiktok.com/x", "tiktok"],
        ["https://www.tiktok.com/@a/video/1", "tiktok"],
        ["https://fb.watch/x", "facebook"],
        ["https://m.facebook.com/reel/1", "facebook"],
        ["https://youtu.be/x", "youtube"],
        ["https://www.youtube.com/shorts/x", "youtube"],
        ["https://m.youtube.com/watch?v=x", "youtube"],
        ["https://www.toprecepty.cz/r", "web"],
        ["https://instagram.com.evil.cz/reel/x", "web"],
        ["https://notinstagram.com/reel/x", "web"],
    ])("%s -> %s", (url, kind) => {
        expect(classifySharedUrl(new URL(url))).toBe(kind);
    });
});

describe("normalizeSourceUrl", () => {
    it.each([
        ["https://www.instagram.com/reel/ABC/?igsh=xyz", "https://instagram.com/reel/ABC"],
        ["https://youtu.be/ID?si=1", "https://www.youtube.com/watch?v=ID"],
        ["http://youtu.be/ID?t=42", "https://www.youtube.com/watch?v=ID"],
        ["https://www.youtube.com/shorts/ID", "https://www.youtube.com/watch?v=ID"],
        ["https://youtube.com/shorts/ID?si=x", "https://www.youtube.com/watch?v=ID"],
        ["https://m.youtube.com/watch?v=ID&feature=share", "https://www.youtube.com/watch?v=ID"],
        ["https://www.youtube.com/watch?v=ID&t=42s&pp=abc&list=PL1", "https://www.youtube.com/watch?v=ID"],
        ["https://youtube.com/watch?list=PL1&v=ID", "https://www.youtube.com/watch?v=ID"],
        ["https://www.youtube.com/playlist?list=PL1", "https://youtube.com/playlist?list=PL1"],
        ["https://web.cz/r?id=5&utm_source=x#top", "https://web.cz/r?id=5"],
        ["https://WWW.Web.cz/?fbclid=1&igshid=2", "https://web.cz"],
        ["https://m.facebook.com/reel/1/", "https://facebook.com/reel/1"],
    ])("%s -> %s", (input, expected) => {
        expect(normalizeSourceUrl(new URL(input))).toBe(expected);
    });
});
