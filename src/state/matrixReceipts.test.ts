/**
 * Tests for the read state of a joined room (WFE-377): the `m.fully_read`
 * marker of its account data and the other users' `m.read` receipts of its
 * ephemeral events, as a `/sync` response delivers them.
 */
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { initialAppState } from './appState';
import type { MatrixSyncedAction } from './matrixSync';
import type { MatrixRoom } from './matrixSyncRoom';
import { appReducer } from './reducer';
import { SyncResponseSchema } from '../api/schemas/matrix/sync';

const ACCOUNT = 'https://wired.example#1';
const ROOM = '!room:wired.example';

/** The action for a response that says {@link room} of the joined room. */
function synced(room: Record<string, unknown>): MatrixSyncedAction {
  const response = v.parse(SyncResponseSchema, {
    next_batch: 's1',
    rooms: { join: { [ROOM]: room } },
  });
  return { type: 'matrixSynced', accountKey: ACCOUNT, response };
}

/** A receipt event: {@link readers} read {@link eventId}, as {@link body} says. */
function receipt(eventId: string, readers: readonly string[], body = {}): Record<string, unknown> {
  const users = Object.fromEntries(readers.map((user) => [user, { ts: 1, ...body }]));
  return { type: 'm.receipt', content: { [eventId]: { 'm.read': users } } };
}

/** The room after the actions. */
function roomAfter(...actions: readonly MatrixSyncedAction[]): MatrixRoom {
  const room = actions.reduce(appReducer, initialAppState()).matrix.get(ACCOUNT)?.rooms.get(ROOM);
  if (room === undefined) {
    throw new Error('the room was not applied');
  }
  return room;
}

describe('a room’s receipts', () => {
  it('maps each reader to the event they read', () => {
    const room = roomAfter(
      synced({ ephemeral: { events: [receipt('$1', ['@bob:x', '@eve:x'])] } }),
    );

    expect([...room.receipts]).toStrictEqual([
      ['@bob:x', '$1'],
      ['@eve:x', '$1'],
    ]);
  });

  it('moves a reader to the newer event and keeps the others', () => {
    const room = roomAfter(
      synced({ ephemeral: { events: [receipt('$1', ['@bob:x', '@eve:x'])] } }),
      synced({ ephemeral: { events: [receipt('$3', ['@bob:x'])] } }),
    );

    expect(Object.fromEntries(room.receipts)).toStrictEqual({ '@bob:x': '$3', '@eve:x': '$1' });
  });

  it('skips thread receipts, counts main-thread ones, and ignores private receipts and other events', () => {
    const room = roomAfter(
      synced({
        ephemeral: {
          events: [
            receipt('$1', ['@bob:x'], { thread_id: '$root' }),
            receipt('$2', ['@eve:x'], { thread_id: 'main' }),
            { type: 'm.receipt', content: { $4: { 'm.read.private': { '@kim:x': { ts: 1 } } } } },
            { type: 'm.receipt', content: { $5: 'junk', $6: { 'm.read': 'junk' } } },
            { type: 'm.typing', content: { user_ids: ['@bob:x'] } },
          ],
        },
      }),
    );

    expect([...room.receipts]).toStrictEqual([['@eve:x', '$2']]);
  });

  it('counts a receipt whose body is not an object, as one for the main timeline', () => {
    const room = roomAfter(
      synced({
        ephemeral: {
          events: [{ type: 'm.receipt', content: { $1: { 'm.read': { '@bob:x': null } } } }],
        },
      }),
    );

    expect([...room.receipts]).toStrictEqual([['@bob:x', '$1']]);
  });

  it('keeps the receipts when a later response brings none', () => {
    const room = roomAfter(
      synced({ ephemeral: { events: [receipt('$1', ['@bob:x'])] } }),
      synced({ ephemeral: { events: [] } }),
    );

    expect([...room.receipts]).toStrictEqual([['@bob:x', '$1']]);
  });
});

describe('a room’s fully-read marker', () => {
  it('is none until the server says', () => {
    expect(roomAfter(synced({})).fullyRead).toBeNull();
  });

  it('is the event of the newest m.fully_read, and stays when a response has none', () => {
    const marked = synced({
      account_data: {
        events: [
          { type: 'm.fully_read', content: { event_id: '$1' } },
          { type: 'm.fully_read', content: { event_id: '$2' } },
          { type: 'm.tag', content: {} },
        ],
      },
    });

    expect(roomAfter(marked).fullyRead).toBe('$2');
    expect(roomAfter(marked, synced({})).fullyRead).toBe('$2');
  });

  it('is none when the event names no event id', () => {
    const marked = synced({ account_data: { events: [{ type: 'm.fully_read', content: {} }] } });

    expect(roomAfter(marked).fullyRead).toBeNull();
  });
});
