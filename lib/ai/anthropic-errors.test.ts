import Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";
import { describeAnthropicError } from "./anthropic-errors";

describe("describeAnthropicError", () => {
    it("describes an invalid API key", () => {
        const error = new Anthropic.AuthenticationError(401, {}, "x", new Headers());
        expect(describeAnthropicError(error)).toBe("Neplatný API klíč.");
    });

    it("describes rate limiting", () => {
        const error = new Anthropic.RateLimitError(429, {}, "x", new Headers());
        expect(describeAnthropicError(error)).toBe("Příliš mnoho požadavků, zkus to za chvíli.");
    });

    it("includes status and message for other API errors", () => {
        const error = new Anthropic.APIError(500, { message: "boom" }, undefined, new Headers());
        expect(describeAnthropicError(error)).toBe("Chyba AI (500): 500 boom");
    });

    it("returns null for unrelated errors", () => {
        expect(describeAnthropicError(new Error("x"))).toBeNull();
    });
});
