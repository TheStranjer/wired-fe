/**
 * Tests for the presence part of the `matrix` slice (WFE-378): a response's
 * `presence.events` become the account's latest presence per user, with or
 * without rooms in the response, and a response with neither leaves the state
 * alone.
 */
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { initialAppState } from './appState';
import type { MatrixSyncedAction } from './matrixSync';
import { appReducer } from './reducer';
import { SyncResponseSchema } from '../api/schemas/matrix/sync';

const ACCOUNT = 'https://wired.example#1';
const OTHER = 'https://other.example#1';

/** An `m.presence` event. */
function presence(sender: string, content: Record<string, unknown>): Record<string, unknown> {
  return { type: 'm.presence', sender, content };
}

/** The action for a response of {@link account} carrying {@link events} and {@link rooms}. */
function synced(
  account: string,
  events: readonly Record<string, unknown>[],
  rooms: Record<string, unknown> = {},
): MatrixSyncedAction {
  const body = { next_batch: 's1', presence: { events }, rooms };
  return { type: 'matrixSynced', accountKey: account, response: v.parse(SyncResponseSchema, body) };
}

describe('matrixSynced presence', () => {
  it('keeps the latest presence per user id of the account, with no room in the response', () => {
    const state = [
      synced(ACCOUNT, [presence('@bob:x', { presence: 'online' })]),
      synced(ACCOUNT, [presence('@bob:x', { presence: 'unavailable', status_msg: 'brb' })]),
    ].reduce(appReducer, initialAppState());

    expect(state.matrix.get(ACCOUNT)?.presence.get('@bob:x')).toStrictEqual({
      state: 'unavailable',
      statusMsg: 'brb',
    });
  });

  it('keeps each account to itself', () => {
    const state = [
      synced(ACCOUNT, [presence('@bob:x', { presence: 'online' })]),
      synced(OTHER, [presence('@bob:x', { presence: 'offline' })]),
    ].reduce(appReducer, initialAppState());

    expect(state.matrix.get(ACCOUNT)?.presence.get('@bob:x')?.state).toBe('online');
    expect(state.matrix.get(OTHER)?.presence.get('@bob:x')?.state).toBe('offline');
  });

  it('keeps the presence when a later response brings a room', () => {
    const state = [
      synced(ACCOUNT, [presence('@bob:x', { presence: 'online' })]),
      synced(ACCOUNT, [], { join: { '!r:x': {} } }),
    ].reduce(appReducer, initialAppState());

    const account = state.matrix.get(ACCOUNT);

    expect(account?.rooms.has('!r:x')).toBe(true);
    expect(account?.presence.get('@bob:x')?.state).toBe('online');
  });

  it('makes the account an entry on a first response with neither rooms nor presence', () => {
    const state = appReducer(initialAppState(), synced(ACCOUNT, []));

    expect(state.matrix.get(ACCOUNT)?.rooms.size).toBe(0);
  });

  it('leaves the state alone for a later response with neither rooms nor presence', () => {
    const before = appReducer(initialAppState(), synced(ACCOUNT, []));

    expect(appReducer(before, synced(ACCOUNT, []))).toBe(before);
  });
});
