import { beforeEach, describe, expect, it } from "vitest";
import { clearPrepChecks, PREP_CHECKS_TTL_MS, prepChecksKey, readPrepChecks, writePrepChecks } from "./prep-checks";

function createMemoryStorage(): Storage {
    const entries = new Map<string, string>();
    return {
        get length() {
            return entries.size;
        },
        clear: () => entries.clear(),
        getItem: (key) => entries.get(key) ?? null,
        key: (index) => [...entries.keys()][index] ?? null,
        removeItem: (key) => void entries.delete(key),
        setItem: (key, value) => void entries.set(key, value),
    };
}

describe("prep checks", () => {
    let storage: Storage;

    beforeEach(() => {
        storage = createMemoryStorage();
    });

    it("reads back what was written", () => {
        writePrepChecks(storage, 1, [3, 5], 1000);
        expect(readPrepChecks(storage, 1, 2000)).toEqual([3, 5]);
    });

    it("keeps recipes apart", () => {
        writePrepChecks(storage, 1, [3], 1000);
        writePrepChecks(storage, 2, [4], 1000);
        expect(readPrepChecks(storage, 1, 1000)).toEqual([3]);
        expect(readPrepChecks(storage, 2, 1000)).toEqual([4]);
    });

    it("expires 12 hours after the last change", () => {
        writePrepChecks(storage, 1, [3, 5], 1000);
        expect(readPrepChecks(storage, 1, 1000 + PREP_CHECKS_TTL_MS)).toEqual([3, 5]);
        expect(readPrepChecks(storage, 1, 1000 + PREP_CHECKS_TTL_MS + 1)).toEqual([]);
    });

    it("removes the entry when nothing is checked", () => {
        writePrepChecks(storage, 1, [3], 1000);
        writePrepChecks(storage, 1, [], 2000);
        expect(storage.getItem(prepChecksKey(1))).toBeNull();
    });

    it("ignores corrupt data", () => {
        storage.setItem(prepChecksKey(1), "{");
        expect(readPrepChecks(storage, 1, 1000)).toEqual([]);
        storage.setItem(prepChecksKey(1), '{"version":1,"ingredientIds":"x"}');
        expect(readPrepChecks(storage, 1, 1000)).toEqual([]);
    });

    it("clears a recipe", () => {
        writePrepChecks(storage, 1, [3], 1000);
        clearPrepChecks(storage, 1);
        expect(readPrepChecks(storage, 1, 1000)).toEqual([]);
    });

    it("survives a throwing storage", () => {
        const throwingStorage = {
            getItem: () => {
                throw new Error("blocked");
            },
            setItem: () => {
                throw new Error("blocked");
            },
            removeItem: () => {
                throw new Error("blocked");
            },
        } as unknown as Storage;
        expect(readPrepChecks(throwingStorage, 1, 1000)).toEqual([]);
        expect(() => writePrepChecks(throwingStorage, 1, [3], 1000)).not.toThrow();
        expect(() => clearPrepChecks(throwingStorage, 1)).not.toThrow();
    });
});
