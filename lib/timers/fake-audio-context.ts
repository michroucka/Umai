import { vi } from "vitest";

// jsdom has no Web Audio, so tests stub window.AudioContext with this recorder.

function createFakeParam() {
    return {
        value: 1,
        setValueAtTime: vi.fn(),
        linearRampToValueAtTime: vi.fn(),
        exponentialRampToValueAtTime: vi.fn(),
    };
}

function createFakeNode() {
    return {
        connect: vi.fn(<T>(destination: T) => destination),
        disconnect: vi.fn(),
    };
}

function createFakeOscillator() {
    return { ...createFakeNode(), frequency: createFakeParam(), start: vi.fn(), stop: vi.fn() };
}

export function createFakeAudioContextClass() {
    const contexts: FakeAudioContext[] = [];

    class FakeAudioContext {
        state = "suspended";
        currentTime = 0;
        destination = createFakeNode();
        resume = vi.fn(() => Promise.resolve());
        suspend = vi.fn(() => {
            this.state = "suspended";
            return Promise.resolve();
        });
        close = vi.fn(() => {
            this.state = "closed";
            return Promise.resolve();
        });
        oscillators: ReturnType<typeof createFakeOscillator>[] = [];

        constructor() {
            contexts.push(this);
        }

        createOscillator() {
            const oscillator = createFakeOscillator();
            this.oscillators.push(oscillator);
            return oscillator;
        }

        createGain() {
            return { ...createFakeNode(), gain: createFakeParam() };
        }

        createDynamicsCompressor() {
            return {
                ...createFakeNode(),
                threshold: createFakeParam(),
                knee: createFakeParam(),
                ratio: createFakeParam(),
                attack: createFakeParam(),
                release: createFakeParam(),
            };
        }
    }

    return { FakeAudioContext, contexts };
}

export function stubAudioContext() {
    const fake = createFakeAudioContextClass();
    vi.stubGlobal("AudioContext", fake.FakeAudioContext);
    return fake.contexts;
}
