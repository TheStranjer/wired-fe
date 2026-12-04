/**
 * Tests for the `matrixEcho` action (WFE-371): an echo added to a synced room,
 * the same echo failed, an echo's event id recorded (WFE-426), and an action for a room or an account the state does
 * not know leaving the state as it was.
 */
import { describe, expect, it } from 'vitest';

import type { MatrixEchoAction } from './matrixEcho';
import { appReducer } from './reducer';
import { ACCOUNT, ROOM_ID, roomDesk, roomSync } from '../test/roomWindow';

const EVENT = {
  type: 'm.room.message',
  sender: '@lain:wired.example',
  origin_server_ts: 0,
  content: { msgtype: 'm.text', body: 'hello' },
};

/** An echo action for {@link roomId} of {@link accountKey}. */
function echo(
  accountKey: string,
  roomId: string,
  change: MatrixEchoAction['change'],
): MatrixEchoAction {
  return { type: 'matrixEcho', accountKey, roomId, change };
}

describe('the matrixEcho action', () => {
  it('adds a pending echo to the room and fails it with the reason', () => {
    const state = roomDesk(roomSync({}));

    const added = appReducer(
      state,
      echo(ACCOUNT.key, ROOM_ID, { kind: 'add', txnId: 't', event: EVENT }),
    );
    const failed = appReducer(
      added,
      echo(ACCOUNT.key, ROOM_ID, { kind: 'fail', txnId: 't', reason: 'no' }),
    );
    const entry = failed.matrix.get(ACCOUNT.key)?.rooms.get(ROOM_ID)?.timeline.byId.get('local:t');

    expect(entry).toMatchObject({ state: 'failed', failure: 'no', txnId: 't' });
  });

  it('records the event id the homeserver gave an echo, which stays pending', () => {
    const state = roomDesk(roomSync({}));

    const added = appReducer(
      state,
      echo(ACCOUNT.key, ROOM_ID, { kind: 'add', txnId: 't', event: EVENT }),
    );
    const sent = appReducer(
      added,
      echo(ACCOUNT.key, ROOM_ID, { kind: 'sent', txnId: 't', eventId: '$t' }),
    );
    const timeline = sent.matrix.get(ACCOUNT.key)?.rooms.get(ROOM_ID)?.timeline;

    expect(timeline?.sentEvents.get('$t')).toBe('t');
    expect(timeline?.byId.get('local:t')?.state).toBe('pending');
  });

  it('leaves the state alone for a room or an account it does not know', () => {
    const state = roomDesk(roomSync({}));
    const change = { kind: 'add', txnId: 't', event: EVENT } as const;

    expect(appReducer(state, echo(ACCOUNT.key, '!gone:wired.example', change))).toBe(state);
    expect(appReducer(state, echo('nobody', ROOM_ID, change))).toBe(state);
  });
});
