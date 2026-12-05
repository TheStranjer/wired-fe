/**
 * A rate gate for a service that asks its clients to go slowly: at most one
 * request per interval, whoever asks. An early request waits for its slot, and
 * one aborted while waiting gives it up without taking it.
 */

/** The time and the timers a gate runs on. */
export type GateClock = {
  /** Milliseconds from any fixed start; never goes backwards. */
  readonly now: () => number;
  /** Calls {@link run} after {@link ms}; answers what cancels that. */
  readonly after: (ms: number, run: () => void) => () => void;
};

/** One gate. */
export type RateGate = {
  /** Waits for a slot and takes it; false when {@link signal} aborts first. */
  readonly turn: (signal: AbortSignal) => Promise<boolean>;
  /** Forgets the last slot taken, so tests do not wait on each other. */
  readonly reset: () => void;
};

/** The browser's monotonic clock and timers, looked up on each use. */
const SYSTEM_CLOCK: GateClock = {
  now: () => performance.now(),
  after: (ms, run) => {
    const timer = setTimeout(run, ms);
    return () => {
      clearTimeout(timer);
    };
  },
};

/** Resolves after {@link ms} on {@link clock}, or as soon as {@link signal} aborts. */
async function pause(ms: number, signal: AbortSignal, clock: GateClock): Promise<void> {
  return new Promise((resolve) => {
    const done = (): void => {
      cancel();
      signal.removeEventListener('abort', done);
      resolve();
    };
    const cancel = clock.after(ms, done);
    signal.addEventListener('abort', done);
  });
}

/** A gate letting one caller through every {@link intervalMs}. */
export function createRateGate(intervalMs: number, clock: GateClock = SYSTEM_CLOCK): RateGate {
  let takenAt = Number.NEGATIVE_INFINITY;
  const turn = async (signal: AbortSignal): Promise<boolean> => {
    if (signal.aborted) {
      return false;
    }
    const now = clock.now();
    const wait = takenAt + intervalMs - now;
    if (wait <= 0) {
      takenAt = now;
      return true;
    }
    await pause(wait, signal, clock);
    // Another waiter may have taken the slot first, so look again.
    return turn(signal);
  };
  return {
    turn,
    reset: () => {
      takenAt = Number.NEGATIVE_INFINITY;
    },
  };
}
