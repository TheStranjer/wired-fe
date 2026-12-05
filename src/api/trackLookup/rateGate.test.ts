/**
 * The rate gate on an injected clock: one slot per interval, waiting in turn,
 * and nothing taken by a caller who gave up.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createRateGate, type GateClock } from './rateGate';

/** A clock moved by hand, and the timers set on it. */
function manualClock() {
  let time = 0;
  const timers = new Set<{ at: number; run: () => void }>();
  const clock: GateClock = {
    now: () => time,
    after: (ms, run) => {
      const timer = { at: time + ms, run };
      timers.add(timer);
      return () => {
        timers.delete(timer);
      };
    },
  };
  const advance = async (ms: number): Promise<void> => {
    time += ms;
    for (const timer of [...timers].filter((candidate) => candidate.at <= time)) {
      timers.delete(timer);
      timer.run();
    }
    // Lets the woken waiters run on to their next stop.
    await vi.advanceTimersByTimeAsync(0);
  };
  return { clock, timers, advance };
}

const SIGNAL = new AbortController().signal;

describe(createRateGate, () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('lets waiting callers through one interval apart', async () => {
    const { clock, advance } = manualClock();
    const gate = createRateGate(1000, clock);
    const second = vi.fn();
    const third = vi.fn();

    await expect(gate.turn(SIGNAL)).resolves.toBe(true);

    void gate.turn(SIGNAL).then(second);
    void gate.turn(SIGNAL).then(third);

    await advance(999);

    expect(second).not.toHaveBeenCalled();

    await advance(1);

    expect(second).toHaveBeenCalledExactlyOnceWith(true);
    expect(third).not.toHaveBeenCalled();

    await advance(1000);

    expect(third).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('gives up an aborted wait without taking the slot or leaving a timer', async () => {
    const { clock, timers, advance } = manualClock();
    const gate = createRateGate(1000, clock);
    const request = new AbortController();
    await gate.turn(SIGNAL);
    const waiting = gate.turn(request.signal);

    request.abort();

    await expect(waiting).resolves.toBe(false);
    expect(timers.size).toBe(0);

    await advance(1000);

    await expect(gate.turn(SIGNAL)).resolves.toBe(true);
  });

  it('takes nothing for a caller already aborted, and starts over on reset', async () => {
    const gate = createRateGate(1000, manualClock().clock);

    await expect(gate.turn(AbortSignal.abort())).resolves.toBe(false);
    await expect(gate.turn(SIGNAL)).resolves.toBe(true);

    gate.reset();

    await expect(gate.turn(SIGNAL)).resolves.toBe(true);
  });
});
