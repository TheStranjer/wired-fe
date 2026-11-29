/**
 * Tests for the direct rooms of the `matrix` slice (WFE-368): `m.direct`
 * account data in a `/sync` response becomes the set of room ids, the newest
 * event wins, a response without it keeps what was known, and a malformed list
 * is skipped.
 */
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { initialAppState } from './appState';
import { directRoomsAfter } from './matrixDirect';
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
