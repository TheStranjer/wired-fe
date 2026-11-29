/**
 * The two timeouts of a verification (WFE-393), per the spec: the request
 * lives 10 minutes from its start, as the machine counts it
 * (`timeRemainingMillis`), and a SAS that was started must go on within a
 * minute. When one runs out, the owner of the session cancels it.
 */
import { type VerificationPhase, isTerminal } from './verificationSession';

/** How long a started SAS may wait for the other side. */
const START_TIMEOUT_MS = 60_000;

/** A running timer. */
type Handle = ReturnType<typeof setTimeout>;

/** The timer handles of one session; null while a timer is not running. */
export type Timers = {
  /** Runs out with the request. */
  overall: Handle | null;
  /** Runs while the SAS is started and no emoji are showing yet. */
  start: Handle | null;
};

/** A session's timers, none running. */
export function newTimers(): Timers {
  return { overall: null, start: null };
}

/** Stops the timer {@link key} of {@link timers}. */
function stop(timers: Timers, key: keyof Timers): void {
  if (timers[key] !== null) {
    clearTimeout(timers[key]);
    Object.assign(timers, { [key]: null });
  }
}

/** Starts the timer {@link key} of {@link timers} unless it is running. */
function start(timers: Timers, key: keyof Timers, schedule: () => Handle): void {
  if (timers[key] === null) {
    Object.assign(timers, { [key]: schedule() });
  }
}

/** Stops every timer of {@link timers}. */
export function stopTimers(timers: Timers): void {
  stop(timers, 'overall');
  stop(timers, 'start');
}

/** What the timers of a session in some phase are set from. */
type Deadline = {
  /** Milliseconds the machine says the request has left. */
  readonly remainingMs: number;
  /** Cancels the session. */
  readonly expire: () => void;
};

/**
 * Brings {@link timers} in line with {@link phase}: none once the session is
 * over; the overall one running since the request began; the start one running
 * only while the SAS is `started`.
 */
export function updateTimers(timers: Timers, phase: VerificationPhase, deadline: Deadline): void {
  if (isTerminal(phase)) {
    stopTimers(timers);
    return;
  }
  start(timers, 'overall', () => setTimeout(deadline.expire, deadline.remainingMs));
  if (phase === 'started') {
    start(timers, 'start', () => setTimeout(deadline.expire, START_TIMEOUT_MS));
  } else {
    stop(timers, 'start');
  }
}
