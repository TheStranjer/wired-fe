/**
 * Tests for the lines of an encrypted room (WFE-389), from a `/sync` response
 * through the decryptor and the reducer: an edit and a reply that were
 * encrypted work as in a clear room, an event that stays shut is a line that
 * says why, an encrypted edit that stays shut is no line, and the key
 * arriving makes the line a message. The machine and the library are fakes.
 */
import * as v from 'valibot';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CRYPTO, clearText, encrypted, fakeMachine } from './decryptFakes';
import { decryptResponse } from './decryptSync';
import { machineFor, machineStateFor } from './machineOwner';
import { SyncResponseSchema } from '../../api/schemas/matrix/sync';
import { loadCrypto } from '../../crypto/load';
import type { MatrixRoom } from '../../state/matrixSyncRoom';
import type { TimelineEvent } from '../../state/matrixTimelineTypes';
import { type AppAction, appReducer } from '../../state/reducer';
import { ACCOUNT, ME, ROOM_ID, roomDesk, syncedRoom } from '../../test/roomWindow';
import { applyEdit } from '../lines/applyEdit';
import { replacedId } from '../lines/content';
import { toLine } from '../lines/toLine';
import type { MatrixLine } from '../lines/types';

vi.mock(import('./machineOwner'), () => ({
  startMachine: vi.fn(),
  startedKeys: vi.fn(),
  stopMachine: vi.fn(),
  forgetCryptoStore: vi.fn(),
  machineFor: vi.fn(),
  machineStateFor: vi.fn(),
}));
vi.mock(import('../../crypto/load'), () => ({ loadCrypto: vi.fn() }));

/** The lines of {@link room}'s timeline, oldest first, with every edit applied: what a room window lists. */
function roomItems(room: MatrixRoom, me: string): readonly MatrixLine[] {
  const entries = room.timeline.events
    .map((id) => room.timeline.byId.get(id))
    .filter((entry) => entry !== undefined);
  const lines = entries.flatMap((entry) => toLine(entry, room.members, me) ?? []);
  const edits = entries
    .map((entry) => entry.event)
    .filter((event) => event.type === 'm.room.message' && replacedId(event.content) !== null);
  return edits.reduce(applyEdit, lines);
}

/** An encrypted edit's outer event: the server shows its relation in the clear. */
function encryptedEdit(id: string): TimelineEvent {
  const event = encrypted(id);
  return { ...event, content: { ...event.content, 'm.relates_to': { rel_type: 'm.replace' } } };
}

/** The clear form of an edit of `$1` to {@link body}. */
function clearEdit(body: string) {
  return {
    clear: {
      type: 'm.room.message',
      content: {
        msgtype: 'm.text',
        body: `* ${body}`,
        'm.new_content': { msgtype: 'm.text', body },
        'm.relates_to': { rel_type: 'm.replace', event_id: '$1' },
      },
    },
  };
}

/** The room after a response with {@link events} was decrypted and synced; what the retry dispatched is in {@link dispatched}. */
async function syncedAfter(events: readonly TimelineEvent[]) {
  const fake = fakeMachine();
  fake.outcomes.set('$1', clearText('helo'));
  fake.outcomes.set('$2', clearEdit('hello'));
  fake.outcomes.set('$3', {
    clear: {
      type: 'm.room.message',
      content: {
        msgtype: 'm.text',
        body: 'answer',
        'm.relates_to': { 'm.in_reply_to': { event_id: '$1' } },
      },
    },
  });
  vi.mocked(machineStateFor).mockReturnValue('open');
  vi.mocked(machineFor).mockResolvedValue(fake.machine);
  const response = v.parse(SyncResponseSchema, {
    next_batch: 's1',
    rooms: { join: { [ROOM_ID]: { timeline: { events } } } },
  });
  const dispatched: AppAction[] = [];
  const decrypted = await decryptResponse(ACCOUNT.key, response, (action) => {
    dispatched.push(action);
  });
  const state = appReducer(roomDesk(), {
    type: 'matrixSynced',
    accountKey: ACCOUNT.key,
    response: decrypted,
  });
  return { fake, state, dispatched };
}

describe('the lines of an encrypted room', () => {
  beforeEach(() => {
    vi.mocked(loadCrypto)
      .mockReset()
      .mockResolvedValue(CRYPTO as never);
  });

  it('applies an encrypted edit to its encrypted message and keeps a reply a reply', async () => {
    const { state } = await syncedAfter([encrypted('$1'), encrypted('$2'), encrypted('$3')]);

    expect(roomItems(syncedRoom(state), ME)).toMatchObject([
      { eventId: '$1', variant: 'text', text: 'hello', edited: true },
      { eventId: '$3', text: 'answer', replyTo: '$1' },
    ]);
  });

  it('shows an event that stays shut as a line that says why, and hides an edit that stays shut', async () => {
    const { state } = await syncedAfter([encrypted('$1'), encrypted('$4'), encryptedEdit('$5')]);

    expect(roomItems(syncedRoom(state), ME)).toMatchObject([
      { eventId: '$1', text: 'helo' },
      { eventId: '$4', variant: 'undecryptable', undecryptable: 'waiting_key', text: '' },
    ]);
  });

  it('turns the line into the message when its key arrives', async () => {
    const { fake, state, dispatched } = await syncedAfter([encrypted('$4', 'S4')]);
    fake.outcomes.set('$4', clearText('at last'));

    await fake.keysArrived([ROOM_ID, 'S4']);
    const next = dispatched.reduce(appReducer, state);

    expect(roomItems(syncedRoom(next), ME)).toMatchObject([
      { eventId: '$4', variant: 'text', text: 'at last' },
    ]);
  });
});
