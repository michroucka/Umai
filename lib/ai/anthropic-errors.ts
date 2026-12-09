import Anthropic from "@anthropic-ai/sdk";

export function describeAnthropicError(error: unknown): string | null {
    if (error instanceof Anthropic.AuthenticationError) return "Neplatný API klíč.";
    if (error instanceof Anthropic.RateLimitError) return "Příliš mnoho požadavků, zkus to za chvíli.";
    if (error instanceof Anthropic.APIConnectionTimeoutError) return "AI neodpověděla včas, zkus to znovu.";
    if (error instanceof Anthropic.APIConnectionError) {
        // The SDK only says "Connection error."; the cause (DNS, TLS, refused) shows up in the server log.
        console.error("Anthropic API connection failed:", error.cause ?? error);
        return "Server se nespojil s AI. Zkontroluj jeho připojení k internetu a zkus to znovu.";
    }
    if (error instanceof Anthropic.APIError) return `Chyba AI (${error.status}): ${error.message}`;
    return null;
}
