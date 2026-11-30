/**
 * An encrypted room for the send tests (WFE-391): lain and bob joined, eve
 * invited, someone gone, and the room's state events. The fake machine that
 * serves it is in src/matrix/encryptedFakes.ts.
 */
import { type SendDesk, sendDesk } from './matrixSend';
import { memberEvent, roomSync, stateEvent, wireEvent } from './roomWindow';

export const BOB = '@bob:wired.example';
export const EVE = '@eve:wired.example';
export const LAIN = '@lain:wired.example';

/** The state event that makes a room encrypted, with the given content. */
export function encryption(content: Record<string, unknown> = {}): Record<string, unknown> {
  return stateEvent('$e', 'm.room.encryption', { algorithm: 'm.megolm.v1.aes-sha2', ...content });
}

/** An `m.room.member` event for {@link userId} with {@link kind}. */
function membership(userId: string, kind: string): Record<string, unknown> {
  return { ...wireEvent(`$m-${userId}`, 'm.room.member', { membership: kind }), state_key: userId };
}

/** The event that sets the history visibility. */
export function visibility(value: string): Record<string, unknown> {
  return stateEvent('$h', 'm.room.history_visibility', { history_visibility: value });
}

/** A desk with an encrypted room of lain and bob, eve invited and someone gone, plus {@link more} state. */
export function encryptedDesk(more: Record<string, unknown>[] = []): SendDesk {
  const state = [
    encryption(),
    memberEvent(LAIN, 'lain'),
    memberEvent(BOB, 'bob'),
    membership(EVE, 'invite'),
    membership('@gone:wired.example', 'leave'),
    ...more,
  ];
  return sendDesk(roomSync({ state }));
}

/** The transaction id the send in {@link paths} used. */
export function txnOf(paths: readonly string[]): string {
  return (
    paths
      .find((path) => path.includes('/send/'))
      ?.split('/')
      .at(-1) ?? ''
  );
}
