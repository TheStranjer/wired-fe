/**
 * Tests for the notifications a `/sync` response makes (WFE-381): the line
 * shape (kind, room name, sender, body, click target data), each kind of
 * message that does and does not count (own, edits, invites, other rooms'
 * focus), the names and power levels read from the room as the response leaves
 * it, and the action that carries them.
 */
import { afterEach, describe, expect, it } from 'vitest';

import { mentionActions } from './mentionNotifications';
import { setRoomFocus } from './roomFocus';
import { FAKE_SESSION, response } from './syncEngineFixtures';
import type { SyncResponse } from '../api/schemas/matrix/sync';
import { initialAppState } from '../state/appState';
import type { MatrixRoom } from '../state/matrixSyncRoom';
import { appReducer } from '../state/reducer';

const ROOM = '!room:wired.example';
const ME = FAKE_SESSION.userId;
const BOB = '@bob:wired.example';

function message(id: string, sender: string, content: Record<string, unknown>) {
  return { event_id: id, type: 'm.room.message', sender, origin_server_ts: 1700000000000, content };
}

function stateEvent(type: string, content: Record<string, unknown>, key = '') {
  return {
    event_id: `$s-${type}-${key}`,
    type,
    state_key: key,
    sender: BOB,
    origin_server_ts: 1,
    content,
  };
}

/** A response in which the room {@link ROOM} has {@link state} and {@link events}. */
function joinedWith(
  events: readonly Record<string, unknown>[],
  state: readonly Record<string, unknown>[] = [],
): SyncResponse {
  return response('s1', {
    rooms: { join: { [ROOM]: { state: { events: state }, timeline: { events } } } },
  });
}

/** The notifications the response makes, with no room known beforehand. */
function made(sync: SyncResponse) {
  const [action] = mentionActions(FAKE_SESSION, new Map(), sync);
  return action?.notifications ?? [];
}

describe('the notification a mention makes', () => {
  const sync = joinedWith(
    [
      message('$m1', BOB, {
        msgtype: 'm.text',
        body: 'look @lain:wired.example',
        'm.mentions': { user_ids: [ME] },
      }),
    ],
    [
      stateEvent('m.room.name', { name: 'The Wired' }),
      stateEvent('m.room.member', { membership: 'join', displayname: 'Bob' }, BOB),
    ],
  );

  it('is a matrix_mention carrying the room, sender and words', () => {
    expect(made(sync)).toStrictEqual([
      expect.objectContaining({
        id: 'matrix:$m1',
        type: 'matrix_mention',
        kind: 'matrix_mention',
        created_at: '2023-11-14T22:13:20.000Z',
        status: null,
        emoji: null,
        report: null,
        chat_message: null,
        matrix: {
          roomId: ROOM,
          roomName: 'The Wired',
          eventId: '$m1',
          body: 'look @lain:wired.example',
        },
      }),
    ]);
  });

  it('names its sender as an account with the room display name', () => {
    expect(made(sync)[0]?.account).toMatchObject({
      id: BOB,
      username: 'bob',
      acct: 'bob:wired.example',
      fqn: 'bob:wired.example',
      display_name: 'Bob',
    });
  });

  it('comes in one matrixMentions action for the account', () => {
    expect(mentionActions(FAKE_SESSION, new Map(), sync)).toStrictEqual([
      { type: 'matrixMentions', accountKey: FAKE_SESSION.accountKey, notifications: made(sync) },
    ]);
  });

  it('keeps the order of the timeline, oldest first', () => {
    const two = joinedWith([
      message('$a', BOB, { body: 'one', 'm.mentions': { user_ids: [ME] } }),
      message('$b', BOB, { body: 'two', 'm.mentions': { user_ids: [ME] } }),
    ]);

    expect(made(two).map((note) => note.id)).toStrictEqual(['matrix:$a', 'matrix:$b']);
  });

  it('shows a sender without a leading @ as it is and an impossible date as the epoch', () => {
    const odd = joinedWith([
      {
        ...message('$a', 'bob', { body: 'Lain?', 'm.mentions': { user_ids: [ME] } }),
        origin_server_ts: 1e20,
      },
    ]);

    expect(made(odd)[0]).toMatchObject({
      created_at: '1970-01-01T00:00:00.000Z',
      account: { acct: 'bob', username: 'bob' },
    });
  });

  it('drops the reply fallback from the words', () => {
    const reply = joinedWith([
      message('$r', BOB, {
        body: '> <@x:y> old\n\nnew words',
        'm.mentions': { user_ids: [ME] },
        'm.relates_to': { 'm.in_reply_to': { event_id: '$old' } },
      }),
    ]);

    expect(made(reply)[0]?.matrix?.body).toBe('new words');
  });
});

describe('which messages make one', () => {
  it('skips your own messages and edits', () => {
    const sync = joinedWith([
      message('$own', ME, { body: 'me @lain:wired.example' }),
      message('$edit', BOB, {
        body: '* @lain:wired.example',
        'm.mentions': { user_ids: [ME] },
        'm.relates_to': { rel_type: 'm.replace', event_id: '$old' },
      }),
    ]);

    expect(mentionActions(FAKE_SESSION, new Map(), sync)).toStrictEqual([]);
  });

  it('reads the legacy body rule with the display name the room gives the user', () => {
    const sync = joinedWith(
      [message('$m', BOB, { body: 'hello Navi' })],
      [stateEvent('m.room.member', { membership: 'join', displayname: 'Navi' }, ME)],
    );

    expect(made(sync).map((note) => note.id)).toStrictEqual(['matrix:$m']);
  });

  it('lets @room through only from someone with the power to ping it', () => {
    const ping = { 'm.mentions': { room: true }, body: 'everyone' };
    const power = stateEvent('m.room.power_levels', { users: { [BOB]: 50 } });
    const asBob = joinedWith([message('$m', BOB, ping)], [power]);
    const asNobody = joinedWith([message('$m', '@eve:wired.example', ping)], [power]);

    expect(made(asBob)).toHaveLength(1);
    expect(made(asNobody)).toHaveLength(0);
  });

  it('makes none for an invite or a response with no room messages', () => {
    const invite = response('s1', {
      rooms: { invite: { [ROOM]: { invite_state: { events: [] } } } },
    });

    expect(mentionActions(FAKE_SESSION, new Map(), invite)).toStrictEqual([]);
    expect(mentionActions(FAKE_SESSION, new Map(), response('s2'))).toStrictEqual([]);
  });

  it('names the room from what the app state already knew of it', () => {
    const before = appReducer(initialAppState(), {
      type: 'matrixSynced',
      accountKey: FAKE_SESSION.accountKey,
      response: joinedWith([], [stateEvent('m.room.name', { name: 'Old Name' })]),
    });
    const rooms =
      before.matrix.get(FAKE_SESSION.accountKey)?.rooms ?? new Map<string, MatrixRoom>();
    const later = joinedWith([message('$m', BOB, { body: 'x', 'm.mentions': { user_ids: [ME] } })]);

    const [action] = mentionActions(FAKE_SESSION, rooms, later);

    expect(action?.notifications[0]?.matrix?.roomName).toBe('Old Name');
  });
});

describe('a room the reader is looking at', () => {
  afterEach(() => {
    setRoomFocus(null);
  });

  const sync = joinedWith([message('$m', BOB, { body: 'x', 'm.mentions': { user_ids: [ME] } })]);
  const focus = { accountKey: FAKE_SESSION.accountKey, roomId: ROOM, atBottom: true };

  it('makes no notification while its window is focused and at the bottom', () => {
    setRoomFocus(focus);

    expect(mentionActions(FAKE_SESSION, new Map(), sync)).toStrictEqual([]);
  });

  it('makes one when the window is scrolled up', () => {
    setRoomFocus({ ...focus, atBottom: false });

    expect(made(sync)).toHaveLength(1);
  });

  it.each([
    ['another room', { ...focus, roomId: '!other:wired.example' }],
    ['another account', { ...focus, accountKey: 'https://other.example#9' }],
    ['nobody', null],
  ])('makes one when %s has the focus', (_who, other) => {
    setRoomFocus(other);

    expect(made(sync)).toHaveLength(1);
  });
});
