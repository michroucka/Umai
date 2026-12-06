/** A descending G5-E5-C5 bell chord, rung three times. Shared with the WAV preview script, so keep it plain data. */
export const CHIME_NOTES_HZ = [783.99, 659.25, 523.25];
export const NOTE_SPACING_S = 0.2;
export const RING_START_TIMES_S = [0, 1.6, 3.2];
export const ATTACK_S = 0.012;
export const NOTE_PEAK_GAIN = 0.45;
/** Slightly inharmonic overtones make it sound like a struck bell; higher partials are quieter and die sooner. */
export const BELL_PARTIALS = [
    { ratio: 1, gain: 1, decayS: 1.6 },
    { ratio: 2, gain: 0.5, decayS: 1.1 },
    { ratio: 3.01, gain: 0.22, decayS: 0.7 },
    { ratio: 4.18, gain: 0.12, decayS: 0.45 },
    { ratio: 5.43, gain: 0.06, decayS: 0.3 },
];
const SILENT_GAIN = 0.0001;
const STOP_FADE_S = 0.05;
const CHIME_LENGTH_S =
    RING_START_TIMES_S.at(-1)! +
    (CHIME_NOTES_HZ.length - 1) * NOTE_SPACING_S +
    ATTACK_S +
    Math.max(...BELL_PARTIALS.map((partial) => partial.decayS));

type AudioContextConstructor = typeof AudioContext;
type AudioSessionNavigator = Navigator & { audioSession?: { type: string } };

let sharedContext: AudioContext | null = null;
let pageHiddenSinceContextCreated = false;
let watchingPageVisibility = false;
const ringingChimeCounts = new WeakMap<AudioContext, number>();

function findAudioContextClass(): AudioContextConstructor | undefined {
    if (typeof window === "undefined") return undefined;
    return (
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: AudioContextConstructor }).webkitAudioContext
    );
}

function resumeIfNotRunning(context: AudioContext) {
    // iOS can also leave the context "interrupted" after the app was in the background, not only "suspended".
    if (context.state !== "running") context.resume().catch(() => {});
}

// On iOS a context that lived through the app going to the background can stay silent for good, even when
// resume() succeeds, so such a context is replaced instead of resumed.
function isStale(context: AudioContext) {
    const state: string = context.state;
    return state === "closed" || state === "interrupted" || pageHiddenSinceContextCreated;
}

// The first tap after the app comes back unlocks a fresh context, so a timer started before the phone was
// locked can still ring without the user touching the timer itself.
function watchPageVisibility() {
    if (watchingPageVisibility) return;
    watchingPageVisibility = true;
    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "hidden") {
            pageHiddenSinceContextCreated = true;
            return;
        }
        document.addEventListener("click", unlockAlarmChime, { capture: true, once: true });
    });
}

/**
 * Call synchronously from the tap that starts a timer. iOS only lets audio start inside a user gesture, so the
 * shared context is created and resumed here and the chime can then ring minutes later without a tap.
 */
export function unlockAlarmChime() {
    const ContextClass = findAudioContextClass();
    if (!ContextClass) return;
    // Without this, Safari mutes Web Audio while the ringer switch is on silent.
    const audioSession = (navigator as AudioSessionNavigator).audioSession;
    if (audioSession) audioSession.type = "playback";
    if (!(sharedContext instanceof ContextClass) || isStale(sharedContext)) {
        if (sharedContext && sharedContext.state !== "closed") sharedContext.close().catch(() => {});
        sharedContext = new ContextClass();
        pageHiddenSinceContextCreated = false;
        watchPageVisibility();
    }
    resumeIfNotRunning(sharedContext);
}

function scheduleBellNote(context: AudioContext, output: AudioNode, frequencyHz: number, startTime: number) {
    return BELL_PARTIALS.map((partial) => {
        const oscillator = context.createOscillator();
        oscillator.frequency.value = frequencyHz * partial.ratio;
        const envelope = context.createGain();
        const peakGain = NOTE_PEAK_GAIN * partial.gain;
        const endTime = startTime + ATTACK_S + partial.decayS;
        envelope.gain.setValueAtTime(0, startTime);
        envelope.gain.linearRampToValueAtTime(peakGain, startTime + ATTACK_S);
        envelope.gain.exponentialRampToValueAtTime(SILENT_GAIN, endTime);
        oscillator.connect(envelope).connect(output);
        oscillator.start(startTime);
        oscillator.stop(endTime);
        return oscillator;
    });
}

/** Rings the chime and returns a function that stops this chime only (other timers may be ringing too). */
export function playAlarmChime(): () => void {
    // Only a context unlocked by a tap can play. Creating one here (e.g. for a timer that finished while the app
    // was closed) cannot make a sound and only fills the console with autoplay warnings.
    const ContextClass = findAudioContextClass();
    const context = ContextClass && sharedContext instanceof ContextClass ? sharedContext : null;
    if (!context) return () => {};
    resumeIfNotRunning(context);

    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 10;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.25;
    const volume = context.createGain();
    volume.connect(compressor).connect(context.destination);

    const now = context.currentTime;
    const oscillators = RING_START_TIMES_S.flatMap((ringStart) =>
        CHIME_NOTES_HZ.flatMap((frequencyHz, noteIndex) =>
            scheduleBellNote(context, volume, frequencyHz, now + ringStart + noteIndex * NOTE_SPACING_S),
        ),
    );

    ringingChimeCounts.set(context, (ringingChimeCounts.get(context) ?? 0) + 1);
    let finished = false;
    const chimeContext = context;
    function finishChime() {
        if (finished) return;
        finished = true;
        const stillRinging = ringingChimeCounts.get(chimeContext)! - 1;
        ringingChimeCounts.set(chimeContext, stillRinging);
        // A running context keeps iOS showing "now playing" in the Dynamic Island after the chime ends.
        // A context once resumed by a tap can be resumed later without one, so the next chime still rings.
        if (stillRinging === 0 && chimeContext.state === "running") chimeContext.suspend().catch(() => {});
    }
    const finishTimeout = setTimeout(finishChime, CHIME_LENGTH_S * 1000);

    let stopped = false;
    return () => {
        if (stopped) return;
        stopped = true;
        clearTimeout(finishTimeout);
        const stopTime = context.currentTime;
        volume.gain.setValueAtTime(volume.gain.value, stopTime);
        volume.gain.linearRampToValueAtTime(0, stopTime + STOP_FADE_S);
        for (const oscillator of oscillators) {
            try {
                oscillator.stop(stopTime + STOP_FADE_S);
            } catch {
                // Already stopped or never started; nothing left to silence.
            }
        }
        setTimeout(
            () => {
                compressor.disconnect();
                finishChime();
            },
            (STOP_FADE_S + 0.05) * 1000,
        );
    };
}
