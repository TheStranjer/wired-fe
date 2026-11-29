/**
 * Sessions for the tests of the verification window (WFE-399): put one into
 * the verification store, as the module does when a request is known, and
 * change it, so a window or a hook can be shown phases without an Olm machine.
 */
import type { VerificationSession } from './verification';
import { type Entry, addEntry, announceChange, patchEntry } from './verificationStore';
import { newTimers } from './verificationTimers';

/** The id of the session {@link sessionFor} makes for {@link accountKey}. */
export function sessionId(accountKey: string): string {
  return `${accountKey}|$flow`;
}

/** An incoming request of {@link accountKey} from Bob's device, with {@link over} changed. */
export function sessionFor(
  accountKey: string,
  over: Partial<VerificationSession> = {},
): VerificationSession {
  return {
    id: sessionId(accountKey),
    otherUser: '@bob:example.org',
    otherDevice: 'BOBDEVICE',
    direction: 'incoming',
    phase: 'requested',
    ...over,
  };
}

/** Starts following {@link session} of {@link accountKey} and tells the change listeners. */
export function putSession(accountKey: string, session: VerificationSession): Entry {
  const entry: Entry = {
    accountKey,
    flowId: '$flow',
    direction: session.direction,
    session,
    reason: null,
    timers: newTimers(),
  };
  addEntry(entry);
  announceChange(entry);
  return entry;
}

/** Moves {@link entry} on to {@link session} and tells the change listeners. */
export function moveSession(entry: Entry, session: VerificationSession): void {
  patchEntry(entry, { session });
  announceChange(entry);
}

/** An incoming request of {@link accountKey} that arrived in a room: no device of the other user is known. */
export function roomSessionFor(accountKey: string): VerificationSession {
  return {
    id: sessionId(accountKey),
    otherUser: '@bob:example.org',
    direction: 'incoming',
    phase: 'requested',
  };
}

/** Seven emoji as the spec's list names them, one twice. */
export const SPEC_EMOJI = [
  { symbol: '🐶', description: 'Dog' },
  { symbol: '🐱', description: 'Cat' },
  { symbol: '🦁', description: 'Lion' },
  { symbol: '🐶', description: 'Dog' },
  { symbol: '👍', description: 'Thumbs up' },
  { symbol: '💡', description: 'Light bulb' },
  { symbol: '🔑', description: 'Key' },
];
