/**
 * Tests for the direct rooms of the `matrix` slice (WFE-368): `m.direct`
 * account data in a `/sync` response becomes the set of room ids, the newest
 * event wins, a response without it keeps what was known, and a malformed list
 * is skipped.
 */
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { initialAppState } from './appState';
import { directRoomsAfter, directRoomsWith, withDirectRoom } from './matrixDirect';
import type { MatrixSyncedAction } from './matrixSync';
import { appReducer } from './reducer';
import { SyncResponseSchema } from '../api/schemas/matrix/sync';

const ACCOUNT = 'https://wired.example#1';

/** The action for a response whose global account data is {@link events}. */
function synced(events: readonly Record<string, unknown>[]): MatrixSyncedAction {
  const response = v.parse(SyncResponseSchema, { next_batch: 's1', account_data: { events } });
  return { type: 'matrixSynced', accountKey: ACCOUNT, response };
}

/** An `m.direct` event with {@link content}. */
function direct(content: Record<string, unknown>): Record<string, unknown> {
  return { type: 'm.direct', content };
}

/** The direct room ids of the account after the actions, sorted. */
function directAfter(...actions: readonly MatrixSyncedAction[]): readonly string[] {
  const state = actions.reduce(appReducer, initialAppState());
  return [...(state.matrix.get(ACCOUNT)?.direct ?? [])].sort();
}

describe(directRoomsAfter, () => {
  it('lists every room of every user', () => {
    const after = directAfter(synced([direct({ '@bob:x': ['!a:x', '!b:x'], '@eve:x': ['!c:x'] })]));

    expect(after).toStrictEqual(['!a:x', '!b:x', '!c:x']);
  });

  it('takes the last m.direct event of a response', () => {
    const after = directAfter(
      synced([direct({ '@bob:x': ['!a:x'] }), direct({ '@bob:x': ['!b:x'] })]),
    );

    expect(after).toStrictEqual(['!b:x']);
  });

  it('replaces what an earlier response said', () => {
    const after = directAfter(
      synced([direct({ '@bob:x': ['!a:x'] })]),
      synced([direct({ '@bob:x': ['!b:x'] })]),
    );

    expect(after).toStrictEqual(['!b:x']);
  });

  it('keeps what it knew when a response has none', () => {
    const after = directAfter(
      synced([direct({ '@bob:x': ['!a:x'] })]),
      synced([{ type: 'm.push_rules', content: {} }]),
    );

    expect(after).toStrictEqual(['!a:x']);
  });

  it('skips what is not a list of room ids', () => {
    const after = directAfter(synced([direct({ '@bob:x': 'nope', '@eve:x': ['!c:x', 7] })]));

    expect(after).toStrictEqual(['!c:x']);
  });
});

describe(directRoomsWith, () => {
  it('lists the room ids of one user, skipping anything that is not a string', () => {
    const content = { '@bob:x': ['!a:x', 3, '!b:x'], '@carol:x': ['!c:x'] };

    expect(directRoomsWith(content, '@bob:x')).toStrictEqual(['!a:x', '!b:x']);
  });

  it('lists nothing for a user it does not know or one whose rooms are not a list', () => {
    expect(directRoomsWith({ '@bob:x': 'nope' }, '@bob:x')).toStrictEqual([]);
    expect(directRoomsWith({}, '@bob:x')).toStrictEqual([]);
  });
});

describe(withDirectRoom, () => {
  it('adds a room to the user and keeps every other entry', () => {
    const content = { '@bob:x': ['!a:x'], '@carol:x': ['!c:x'] };

    expect(withDirectRoom(content, '@bob:x', '!new:x')).toStrictEqual({
      '@bob:x': ['!a:x', '!new:x'],
      '@carol:x': ['!c:x'],
    });
    expect(content['@bob:x']).toStrictEqual(['!a:x']);
  });

  it('starts a list for a user with none', () => {
    expect(withDirectRoom({ '@carol:x': ['!c:x'] }, '@bob:x', '!new:x')).toStrictEqual({
      '@carol:x': ['!c:x'],
      '@bob:x': ['!new:x'],
    });
  });
});
