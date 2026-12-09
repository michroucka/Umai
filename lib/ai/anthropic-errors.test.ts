import Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it, vi } from "vitest";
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

    it("describes a failed connection without the undefined status and logs its cause", () => {
        const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
        const cause = new Error("getaddrinfo ENOTFOUND api.anthropic.com");
        const error = new Anthropic.APIConnectionError({ cause });

        expect(describeAnthropicError(error)).toBe(
            "Server se nespojil s AI. Zkontroluj jeho připojení k internetu a zkus to znovu.",
        );
        expect(consoleError).toHaveBeenCalledWith("Anthropic API connection failed:", cause);
        consoleError.mockRestore();
    });

    it("describes a timeout", () => {
        expect(describeAnthropicError(new Anthropic.APIConnectionTimeoutError())).toBe(
            "AI neodpověděla včas, zkus to znovu.",
        );
    });

    it("returns null for unrelated errors", () => {
        expect(describeAnthropicError(new Error("x"))).toBeNull();
    });
});
