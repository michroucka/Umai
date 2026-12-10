// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import { AppResumeHandler, REFRESH_AFTER_HIDDEN_MS } from "@/components/layout/app-resume-handler";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

let workerEvents: EventTarget;

beforeEach(() => {
    workerEvents = new EventTarget();
    Object.defineProperty(navigator, "serviceWorker", { value: workerEvents, configurable: true });
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.useRealTimers();
});

function messageFromWorker(data: unknown) {
    act(() => {
        workerEvents.dispatchEvent(new MessageEvent("message", { data }));
    });
}

function setVisibility(state: DocumentVisibilityState) {
    vi.spyOn(document, "visibilityState", "get").mockReturnValue(state);
    act(() => {
        document.dispatchEvent(new Event("visibilitychange"));
    });
}

describe("AppResumeHandler", () => {
    it("opens the path from an open-url message", () => {
        render(<AppResumeHandler />);
        messageFromWorker({ type: "open-url", url: "/recipes/7" });
        expect(router.push).toHaveBeenCalledWith("/recipes/7");
    });

    it.each(["https://evil.example/x", "//evil.example/x", "recipes/7", "/\\evil.example", 42, undefined])(
        "ignores the url %s",
        (url) => {
            render(<AppResumeHandler />);
            messageFromWorker({ type: "open-url", url });
            expect(router.push).not.toHaveBeenCalled();
        },
    );

    it("ignores other message types", () => {
        render(<AppResumeHandler />);
        messageFromWorker({ type: "other", url: "/recipes/7" });
        expect(router.push).not.toHaveBeenCalled();
    });

    it("refreshes when the app becomes visible after a while in the background", () => {
        vi.useFakeTimers({ toFake: ["Date"] });
        render(<AppResumeHandler />);
        setVisibility("hidden");
        vi.advanceTimersByTime(REFRESH_AFTER_HIDDEN_MS);
        setVisibility("visible");
        expect(router.refresh).toHaveBeenCalledTimes(1);
    });

    it("does not refresh after a quick look at another app", () => {
        vi.useFakeTimers({ toFake: ["Date"] });
        render(<AppResumeHandler />);
        setVisibility("hidden");
        vi.advanceTimersByTime(REFRESH_AFTER_HIDDEN_MS - 1000);
        setVisibility("visible");
        expect(router.refresh).not.toHaveBeenCalled();
    });

    it("does not refresh when the app becomes hidden", () => {
        render(<AppResumeHandler />);
        setVisibility("hidden");
        expect(router.refresh).not.toHaveBeenCalled();
    });

    it("stops listening after unmount", () => {
        vi.useFakeTimers({ toFake: ["Date"] });
        const { unmount } = render(<AppResumeHandler />);
        setVisibility("hidden");
        unmount();
        vi.advanceTimersByTime(REFRESH_AFTER_HIDDEN_MS);
        messageFromWorker({ type: "open-url", url: "/recipes/7" });
        setVisibility("visible");
        expect(router.push).not.toHaveBeenCalled();
        expect(router.refresh).not.toHaveBeenCalled();
    });
});
