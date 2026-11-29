/**
 * Tests for the typers of a room in the `matrix` slice (WFE-376): each sync's
 * `m.typing` replaces the list, and a sync without one keeps it.
 */
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { initialAppState } from './appState';
import type { MatrixSyncedAction } from './matrixSync';
import { appReducer } from './reducer';
import { SyncResponseSchema } from '../api/schemas/matrix/sync';

const ACCOUNT = 'https://wired.example#1';
const ROOM = '!room:wired.example';

/** A response whose joined room has the ephemeral {@link ephemeral}. */
function synced(ephemeral: readonly Record<string, unknown>[]): MatrixSyncedAction {
  const join = { [ROOM]: { ephemeral: { events: ephemeral } } };
  const response = v.parse(SyncResponseSchema, { next_batch: 's1', rooms: { join } });
  return { type: 'matrixSynced', accountKey: ACCOUNT, response };
}

/** An `m.typing` event of {@link ids}. */
function typing(...ids: readonly string[]): Record<string, unknown> {
  return { type: 'm.typing', content: { user_ids: ids } };
}

/** Who is typing in the room after the responses. */
function typersAfter(...actions: readonly MatrixSyncedAction[]): readonly string[] | undefined {
  return actions.reduce(appReducer, initialAppState()).matrix.get(ACCOUNT)?.rooms.get(ROOM)?.typing;
}

describe('a room typing list in the matrix slice', () => {
  it('starts empty and takes the list of the first sync', () => {
    expect(typersAfter(synced([]))).toStrictEqual([]);
    expect(typersAfter(synced([typing('@a:x', '@b:x')]))).toStrictEqual(['@a:x', '@b:x']);
  });

  it('replaces the previous list on every sync that carries one', () => {
    expect(typersAfter(synced([typing('@a:x', '@b:x')]), synced([typing('@c:x')]))).toStrictEqual([
      '@c:x',
    ]);
    expect(typersAfter(synced([typing('@a:x')]), synced([typing()]))).toStrictEqual([]);
  });

  it('keeps the list when a sync has no m.typing event', () => {
    expect(typersAfter(synced([typing('@a:x')]), synced([]))).toStrictEqual(['@a:x']);
  });
});
