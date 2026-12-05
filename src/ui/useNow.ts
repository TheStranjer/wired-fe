/**
 * The one clock every age on the page ticks by (decision 15): a single
 * `setInterval` shared by all subscribers, running only while something uses
 * it and the page is visible. Becoming visible again ticks at once.
 */
import { useEffect, useState } from 'react';

/** How often ages are brought up to date, in milliseconds. */
const TICK_MS = 15_000;

type Listener = (now: Date) => void;

const listeners = new Set<Listener>();
let timer: ReturnType<typeof setInterval> | undefined;

/** Hand every subscriber the current moment. */
function tick(): void {
  const now = new Date();
  for (const listener of listeners) {
    listener(now);
  }
}

/** Stop the interval, if one runs. */
function halt(): void {
  clearInterval(timer);
  timer = undefined;
}

/** Start the interval, unless it already runs or the page is hidden. */
function run(): void {
  if (timer === undefined && document.visibilityState !== 'hidden') {
    timer = setInterval(tick, TICK_MS);
  }
}

/** Pause while the page is hidden; catch up and resume when it shows again. */
function onVisibilityChange(): void {
  if (document.visibilityState === 'hidden') {
    halt();
    return;
  }
  tick();
  run();
}

/** Call {@link listener} on every tick until the returned function is called. */
function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  // Adding the same function twice is a no-op, so one handler serves them all.
  document.addEventListener('visibilitychange', onVisibilityChange);
  run();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      halt();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    }
  };
}

/** The current moment: taken at mount, then re-taken on every tick of the shared clock. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => subscribe(setNow), []);
  return now;
}
