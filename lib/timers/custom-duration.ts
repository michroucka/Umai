export const MIN_CUSTOM_SECONDS = 30;
export const MAX_CUSTOM_SECONDS = 10_800;
export const TAP_STEP_SECONDS = 30;

const HOLD_STEPS = [
    { fromRepeat: 10, seconds: 600 },
    { fromRepeat: 4, seconds: 300 },
    { fromRepeat: 0, seconds: 60 },
];

export function holdStepSeconds(repeatIndex: number): number {
    return HOLD_STEPS.find(({ fromRepeat }) => repeatIndex >= fromRepeat)!.seconds;
}

export function stepCustomSeconds(current: number, direction: 1 | -1, stepSeconds: number): number {
    const snapped =
        direction === 1
            ? Math.floor(current / stepSeconds) * stepSeconds + stepSeconds
            : Math.ceil(current / stepSeconds) * stepSeconds - stepSeconds;
    return Math.min(MAX_CUSTOM_SECONDS, Math.max(MIN_CUSTOM_SECONDS, snapped));
}
