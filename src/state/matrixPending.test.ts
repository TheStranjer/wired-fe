/**
 * Tests for the rooms awaited after a join or a creation (WFE-420):
 * `matrixAwaited` adds the room, each `/sync` section that lists it removes it,
 * and an entry made by a join alone does not pass for an answered `/sync`.
 */
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { type AppState, initialAppState } from './appState';
import { roomAwaited } from './matrixPending';
import type { MatrixSyncedAction } from './matrixSync';
import { appReducer } from './reducer';
import { SyncResponseSchema } from '../api/schemas/matrix/sync';

const ACCOUNT = 'https://wired.example#1';
const ROOM = '!room:wired.example';
const OTHER = '!other:wired.example';

/** The action for a response whose `rooms` is {@link rooms}. */
function synced(rooms: Record<string, unknown> = {}): MatrixSyncedAction {
  const response = v.parse(SyncResponseSchema, { next_batch: 's1', rooms });
  return { type: 'matrixSynced', accountKey: ACCOUNT, response };
}

/** The state after `/sync` has answered once with no rooms. */
function answered(): AppState {
  return appReducer(initialAppState(), synced());
}

/** The rooms the account of {@link state} awaits. */
function pendingOf(state: AppState): readonly string[] {
  return [...(state.matrix.get(ACCOUNT)?.pending ?? [])];
}

describe('matrixAwaited', () => {
  it('adds the room to the awaited ones', () => {
    const one = appReducer(answered(), roomAwaited(ACCOUNT, ROOM));
    const two = appReducer(one, roomAwaited(ACCOUNT, OTHER));

    expect(pendingOf(two)).toStrictEqual([ROOM, OTHER]);
    expect(two.matrix.get(ACCOUNT)?.awaitingFirstSync).toBe(false);
  });

  it('leaves the state alone for a room /sync has already brought', () => {
    const joined = appReducer(initialAppState(), synced({ join: { [ROOM]: {} } }));

    expect(appReducer(joined, roomAwaited(ACCOUNT, ROOM))).toBe(joined);
  });

  it.each([
    ['join', {}],
    ['leave', {}],
    ['invite', { invite_state: { events: [] } }],
  ])('removes the room once a response lists it under rooms.%s', (section, entry) => {
    const waiting = [ROOM, OTHER].reduce(
      (state, roomId) => appReducer(state, roomAwaited(ACCOUNT, roomId)),
      answered(),
    );

    const after = appReducer(waiting, synced({ [section]: { [ROOM]: entry } }));

    expect(pendingOf(after)).toStrictEqual([OTHER]);
  });

  it('keeps the room through a response that does not list it', () => {
    const waiting = appReducer(answered(), roomAwaited(ACCOUNT, ROOM));

    expect(pendingOf(appReducer(waiting, synced()))).toStrictEqual([ROOM]);
    expect(pendingOf(appReducer(waiting, synced({ join: { [OTHER]: {} } })))).toStrictEqual([ROOM]);
  });

  it('marks an entry it made itself as still waiting for the first response', () => {
    const early = appReducer(initialAppState(), roomAwaited(ACCOUNT, ROOM));
    const again = appReducer(early, roomAwaited(ACCOUNT, OTHER));

    expect(again.matrix.get(ACCOUNT)?.awaitingFirstSync).toBe(true);

    const first = appReducer(again, synced());

    expect(first.matrix.get(ACCOUNT)?.awaitingFirstSync).toBe(false);
    expect(pendingOf(first)).toStrictEqual([ROOM, OTHER]);
  });
});
