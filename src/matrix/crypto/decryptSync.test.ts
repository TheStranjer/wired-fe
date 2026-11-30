/**
 * Tests for decrypting the timelines of a `/sync` response and of a page of
 * `/messages` (WFE-389): encrypted events are opened or marked before they
 * reach the reducer, the rest of the response is untouched, nothing happens
 * while the account's machine is not open, and a key that arrives later
 * retries what stayed unreadable. The machine and the library are fakes.
 */
import * as v from 'valibot';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CRYPTO, clearText, encrypted, fakeMachine } from './decryptFakes';
import { decryptPage, decryptResponse } from './decryptSync';
import { machineFor, machineStateFor } from './machineOwner';
import { SyncResponseSchema } from '../../api/schemas/matrix/sync';
import { loadCrypto } from '../../crypto/load';
import type { OlmMachine } from '../../crypto/machine';
import type { TimelineEvent } from '../../state/matrixTimelineTypes';

vi.mock(import('./machineOwner'), () => ({
  startMachine: vi.fn(),
  startedKeys: vi.fn(),
  stopMachine: vi.fn(),
  forgetCryptoStore: vi.fn(),
  machineFor: vi.fn(),
  machineStateFor: vi.fn(),
}));
vi.mock(import('../../crypto/load'), () => ({ loadCrypto: vi.fn() }));

const ROOM = '!room:wired.example';
let counter = 0;

/** A response whose room has the events {@link ids} (encrypted) and a plain message `$plain`. */
function sync(...ids: readonly string[]): ReturnType<typeof parse> {
  const wire = ids.map((id) => encrypted(id));
  const plain = {
    event_id: '$plain',
    type: 'm.room.message',
    sender: '@bob:wired.example',
    origin_server_ts: 6,
    content: { msgtype: 'm.text', body: 'plain' },
  };
  return parse({
    next_batch: 's1',
    rooms: { join: { [ROOM]: { timeline: { events: [...wire, plain], limited: true } } } },
  });
}

/** Parses a wire body. */
function parse(body: unknown) {
  return v.parse(SyncResponseSchema, body);
}

/** An account key no other test used, so no test sees another's undecryptable events. */
function fresh(): string {
  counter += 1;
  return `acct-${String(counter)}`;
}

/** Makes the account's machine {@link machine}, open. */
function open(machine: OlmMachine): void {
  vi.mocked(machineStateFor).mockReturnValue('open');
  vi.mocked(machineFor).mockResolvedValue(machine);
}

describe(decryptResponse, () => {
  beforeEach(() => {
    vi.mocked(loadCrypto)
      .mockReset()
      .mockResolvedValue(CRYPTO as never);
    vi.mocked(machineFor).mockReset().mockReturnValue(null);
    vi.mocked(machineStateFor).mockReset().mockReturnValue(null);
  });

  it('opens the encrypted events of the joined rooms and marks the ones that stay shut', async () => {
    const fake = fakeMachine();
    fake.outcomes.set('$a', clearText('hello'));
    open(fake.machine);

    const decrypted = await decryptResponse(fresh(), sync('$a', '$b'), vi.fn());

    const events: readonly TimelineEvent[] | undefined =
      decrypted.rooms.join[ROOM]?.timeline.events;

    expect(events?.map(({ event_id: id, type, utd }) => [id, type, utd])).toStrictEqual([
      ['$a', 'm.room.message', undefined],
      ['$b', 'm.room.encrypted', 'waiting_key'],
      ['$plain', 'm.room.message', undefined],
    ]);
    expect(events?.[0]?.content).toStrictEqual({ msgtype: 'm.text', body: 'hello' });
  });

  it('leaves the rest of the response as it was', async () => {
    const fake = fakeMachine();
    open(fake.machine);
    const response = sync('$a');

    const decrypted = await decryptResponse(fresh(), response, vi.fn());

    expect(decrypted).toMatchObject({ next_batch: 's1' });
    expect(decrypted.rooms.join[ROOM]?.timeline.limited).toBe(true);
    expect(decrypted.to_device).toStrictEqual(response.to_device);
  });

  it.each([
    ['never started', null, null],
    ['still opening', 'opening', null],
    ['open, with no machine to give', 'open', null],
  ] as const)('returns the response itself while the machine is %s', async (_name, state, held) => {
    vi.mocked(machineStateFor).mockReturnValue(state);
    vi.mocked(machineFor).mockReturnValue(held);
    const response = sync('$a');

    await expect(decryptResponse(fresh(), response, vi.fn())).resolves.toBe(response);
  });

  it('retries what stayed unreadable when the key arrives, telling the dispatcher', async () => {
    const fake = fakeMachine();
    open(fake.machine);
    const dispatch = vi.fn();
    const accountKey = fresh();
    await decryptResponse(accountKey, sync('$a'), dispatch);
    await decryptResponse(accountKey, sync('$a'), dispatch);
    fake.outcomes.set('$a', clearText('late'));

    await fake.keysArrived([ROOM, 'S1']);

    expect(fake.registered()).toBe(1);
    expect(dispatch).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ type: 'matrixDecrypted', accountKey, roomId: ROOM }),
    );
  });
});

describe(decryptPage, () => {
  beforeEach(() => {
    vi.mocked(loadCrypto)
      .mockReset()
      .mockResolvedValue(CRYPTO as never);
    vi.mocked(machineFor).mockReset().mockReturnValue(null);
    vi.mocked(machineStateFor).mockReset().mockReturnValue(null);
  });

  it('decrypts the older events of a page of history, newest first as it came', async () => {
    const fake = fakeMachine();
    fake.outcomes.set('$new', clearText('newer'));
    fake.outcomes.set('$old', clearText('older'));
    open(fake.machine);

    const page = await decryptPage(fresh(), ROOM, [encrypted('$new'), encrypted('$old')]);

    expect(page.map((event) => [event.event_id, event.type, event.content['body']])).toStrictEqual([
      ['$new', 'm.room.message', 'newer'],
      ['$old', 'm.room.message', 'older'],
    ]);
  });

  it('returns the page itself while the machine is not open', async () => {
    const chunk = [encrypted('$old')];

    await expect(decryptPage(fresh(), ROOM, chunk)).resolves.toBe(chunk);
  });

  it('holds a page event that stays shut for the retry of its key', async () => {
    const fake = fakeMachine();
    open(fake.machine);
    const accountKey = fresh();
    await decryptPage(accountKey, ROOM, [encrypted('$old')]);
    const dispatch = vi.fn();
    await decryptResponse(accountKey, sync(), dispatch);
    fake.outcomes.set('$old', clearText('older'));

    await fake.keysArrived([ROOM, 'S1']);

    expect(dispatch).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        events: [expect.objectContaining({ event_id: '$old', type: 'm.room.message' })],
      }),
    );
  });
});
