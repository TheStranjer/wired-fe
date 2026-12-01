/**
 * Tests for `resolveRoomTarget` (WFE-408): the room of the focused window with
 * the bound Matrix session of its account; a room window of no account, an
 * account with no session, and a room `/sync` has not delivered are each the
 * one "not available" line.
 */
import { describe, expect, it } from 'vitest';

import { resolveRoomTarget } from './roomTarget';
import { appReducer } from '../state/reducer';
import { CREATED_BY_ME, contextOn } from '../test/roomCommand';
import { ACCOUNT, ME, ROOM_ID, roomDesk, roomSync } from '../test/roomWindow';

const SYNCED = roomSync({ state: [CREATED_BY_ME] });

describe(resolveRoomTarget, () => {
  it('gives the room, the acting user and the account session', () => {
    const target = resolveRoomTarget(contextOn(roomDesk(SYNCED)).context);

    expect(target).toMatchObject({
      ok: true,
      value: { roomId: ROOM_ID, userId: ME, session: { baseUrl: 'https://wired.example' } },
    });
  });

  it('is unavailable for a room window of no account', () => {
    const state = appReducer(roomDesk(SYNCED), {
      type: 'windows',
      action: { type: 'open', ref: { kind: 'room', accountKey: null, target: null }, title: 'x' },
    });

    const target = resolveRoomTarget(contextOn(state).context);

    expect(target).toStrictEqual({ ok: false, error: 'This room is not available yet' });
  });

  it('is unavailable for an account without a Matrix identity', () => {
    const desk = roomDesk(SYNCED);
    const state = { ...desk, accounts: [{ ...ACCOUNT, matrix: null }] };

    const target = resolveRoomTarget(contextOn(state).context);

    expect(target).toStrictEqual({ ok: false, error: 'This room is not available yet' });
  });
});
