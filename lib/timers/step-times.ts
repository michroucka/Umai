import { MAX_TIMER_MS } from "@/lib/timers/timer-limits";

export type StepTextPart = { type: "text"; value: string } | { type: "time"; value: string; durationMs: number };

type TimeUnit = { rank: number; ms: number };

const HOUR: TimeUnit = { rank: 3, ms: 3_600_000 };
const MINUTE: TimeUnit = { rank: 2, ms: 60_000 };
const SECOND: TimeUnit = { rank: 1, ms: 1000 };

const NUMBER = String.raw`\d+(?:[.,]\d+)?`;
// Longest alternatives first, so "minut" is not cut short to "min".
const UNIT = String.raw`hodin[auy]?|hod|h|minut[auy]?|min|sekund[auy]?|sek|s`;
const CHUNK_TAIL = String.raw`\s*(?<unit>${UNIT})(?!\p{L})`;
const FIRST_CHUNK = String.raw`(?<![\p{L}\d/])(?<number>${NUMBER})(?:\s*[–-]\s*${NUMBER})?${CHUNK_TAIL}`;
const FOLLOWING_CHUNK = String.raw`\s+(?<number>${NUMBER})${CHUNK_TAIL}`;

const firstChunkPattern = new RegExp(FIRST_CHUNK, "giu");
const followingChunkPattern = new RegExp(FOLLOWING_CHUNK, "iuy");
const MAX_CHUNKS = 3;

function unitOf(unitText: string): TimeUnit {
    const unit = unitText.toLowerCase();
    if (unit.startsWith("h")) return HOUR;
    if (unit.startsWith("m")) return MINUTE;
    return SECOND;
}

function chunkDurationMs(numberText: string, unit: TimeUnit): number {
    return Math.round(Number(numberText.replace(",", ".")) * unit.ms);
}

export function splitStepTimes(text: string): StepTextPart[] {
    const parts: StepTextPart[] = [];
    let textStart = 0;

    firstChunkPattern.lastIndex = 0;
    let first: RegExpExecArray | null;
    while ((first = firstChunkPattern.exec(text))) {
        let unit = unitOf(first.groups!.unit);
        let durationMs = chunkDurationMs(first.groups!.number, unit);
        let end = first.index + first[0].length;

        for (let chunks = 1; chunks < MAX_CHUNKS; chunks++) {
            followingChunkPattern.lastIndex = end;
            const following = followingChunkPattern.exec(text);
            if (!following) break;
            const followingUnit = unitOf(following.groups!.unit);
            if (followingUnit.rank >= unit.rank) break;
            unit = followingUnit;
            durationMs += chunkDurationMs(following.groups!.number, unit);
            end += following[0].length;
        }

        firstChunkPattern.lastIndex = end;
        if (durationMs <= 0 || durationMs > MAX_TIMER_MS) continue;

        if (first.index > textStart) parts.push({ type: "text", value: text.slice(textStart, first.index) });
        parts.push({ type: "time", value: text.slice(first.index, end), durationMs });
        textStart = end;
    }

    if (textStart < text.length) parts.push({ type: "text", value: text.slice(textStart) });
    return parts;
}
