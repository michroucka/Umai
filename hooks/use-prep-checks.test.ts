// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { usePrepChecks } from "@/hooks/use-prep-checks";
import { readPrepChecks, writePrepChecks } from "@/lib/recipes/prep-checks";

const RECIPE_ID = 7;

beforeEach(() => {
    localStorage.clear();
});

describe("usePrepChecks", () => {
    it("loads ticks saved earlier", () => {
        writePrepChecks(localStorage, RECIPE_ID, [2], Date.now());

        const { result } = renderHook(() => usePrepChecks(RECIPE_ID));

        expect(result.current.checkedIds.has(2)).toBe(true);
    });

    it("toggles and saves", () => {
        const { result } = renderHook(() => usePrepChecks(RECIPE_ID));

        act(() => result.current.toggle(2));
        expect(result.current.checkedIds.has(2)).toBe(true);
        expect(readPrepChecks(localStorage, RECIPE_ID, Date.now())).toEqual([2]);

        act(() => result.current.toggle(2));
        expect(result.current.checkedIds.size).toBe(0);
        expect(readPrepChecks(localStorage, RECIPE_ID, Date.now())).toEqual([]);
    });

    it("clear removes all ticks", () => {
        const { result } = renderHook(() => usePrepChecks(RECIPE_ID));

        act(() => result.current.toggle(2));
        act(() => result.current.toggle(3));
        act(() => result.current.clear());

        expect(result.current.checkedIds.size).toBe(0);
        expect(readPrepChecks(localStorage, RECIPE_ID, Date.now())).toEqual([]);
    });
});
