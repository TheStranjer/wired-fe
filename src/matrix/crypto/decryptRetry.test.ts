/**
 * Tests for the undecryptable set and the retry when a room key arrives
 * (WFE-389): only the events whose session id matches the key are decrypted
 * again, the ones that open leave the set, the others stay, and one machine is
 * watched once. The machine and the library module are fakes.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CRYPTO, clearText, encrypted, fakeMachine } from './decryptFakes';
import { watchRoomKeys } from './decryptRetry';
import { decryptRoomEvents } from './decryptRoom';
import { loadCrypto } from '../../crypto/load';
import type { MatrixDecryptedAction } from '../../state/matrixDecrypted';
import { MAX_TIMELINE_EVENTS } from '../../state/matrixTimelineTypes';

vi.mock(import('../../crypto/load'), () => ({ loadCrypto: vi.fn() }));

const ROOM = '!room:wired.example';
let counter = 0;

/** A set-up of a fresh account (the set is module state), with a machine that is watched. */
function setup(): {
  fake: ReturnType<typeof fakeMachine>;
  scope: { accountKey: string; roomId: string };
  dispatch: ReturnType<typeof vi.fn<(action: MatrixDecryptedAction) => void>>;
} {
  counter += 1;
  const fake = fakeMachine();
  const dispatch = vi.fn<(action: MatrixDecryptedAction) => void>();
  const scope = { accountKey: `acct-${String(counter)}`, roomId: ROOM };
  watchRoomKeys(fake.machine, scope.accountKey, dispatch);
  return { fake, scope, dispatch };
}

describe('retrying when a room key arrives', () => {
  beforeEach(() => {
    vi.mocked(loadCrypto)
      .mockReset()
      .mockResolvedValue(CRYPTO as never);
  });

  it('decrypts again only the events of the session whose key arrived', async () => {
    const { fake, scope, dispatch } = setup();
    await decryptRoomEvents(fake.machine, scope, [encrypted('$a', 'S1'), encrypted('$b', 'S2')]);
    fake.outcomes.set('$a', clearText('first'));
    fake.outcomes.set('$b', clearText('second'));
    fake.decrypt.mockClear();

    await fake.keysArrived([ROOM, 'S1']);

    expect(fake.decrypt).toHaveBeenCalledTimes(1);
    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(dispatch.mock.calls[0]?.[0]).toMatchObject({
      type: 'matrixDecrypted',
      accountKey: scope.accountKey,
      roomId: ROOM,
      events: [{ event_id: '$a', content: { body: 'first' } }],
    });
  });

  it('retries the other session when its key arrives later', async () => {
    const { fake, scope, dispatch } = setup();
    await decryptRoomEvents(fake.machine, scope, [encrypted('$a', 'S1'), encrypted('$b', 'S2')]);
    fake.outcomes.set('$b', clearText('second'));

    await fake.keysArrived([ROOM, 'S2']);

    expect(dispatch.mock.calls[0]?.[0].events).toMatchObject([
      { event_id: '$b', type: 'm.room.message' },
    ]);
  });

  it('does nothing for a session no event waits for, or one of another room', async () => {
    const { fake, scope, dispatch } = setup();
    await decryptRoomEvents(fake.machine, scope, [encrypted('$a', 'S1')]);
    fake.decrypt.mockClear();

    await fake.keysArrived([ROOM, 'S9'], ['!other:wired.example', 'S1']);

    expect(fake.decrypt).not.toHaveBeenCalled();
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('retries the sessions of one callback one after the other', async () => {
    const { fake, scope, dispatch } = setup();
    await decryptRoomEvents(fake.machine, scope, [encrypted('$a', 'S1'), encrypted('$b', 'S2')]);
    fake.outcomes.set('$a', clearText('first'));
    fake.outcomes.set('$b', clearText('second'));

    await fake.keysArrived([ROOM, 'S1'], [ROOM, 'S2']);

    expect(dispatch).toHaveBeenCalledTimes(2);
  });

  it('forgets an event once it decrypts', async () => {
    const { fake, scope, dispatch } = setup();
    await decryptRoomEvents(fake.machine, scope, [encrypted('$a', 'S1')]);
    fake.outcomes.set('$a', clearText('first'));
    await fake.keysArrived([ROOM, 'S1']);
    dispatch.mockClear();

    await fake.keysArrived([ROOM, 'S1']);

    expect(dispatch).not.toHaveBeenCalled();
  });

  it('keeps an event that still cannot be read, with the reason of the retry', async () => {
    const { fake, scope, dispatch } = setup();
    await decryptRoomEvents(fake.machine, scope, [encrypted('$a', 'S1')]);

    await fake.keysArrived([ROOM, 'S1']);
    await fake.keysArrived([ROOM, 'S1']);

    expect(dispatch).toHaveBeenCalledTimes(2);
    expect(dispatch.mock.calls[1]?.[0].events).toMatchObject([
      { event_id: '$a', type: 'm.room.encrypted', utd: 'waiting_key' },
    ]);
  });

  it('holds the newest events of a room only, as many as a timeline holds', async () => {
    const { fake, scope, dispatch } = setup();
    const events = Array.from({ length: MAX_TIMELINE_EVENTS + 1 }, (_, index) =>
      encrypted(`$e${String(index)}`, 'S1'),
    );
    for (const event of events) {
      await decryptRoomEvents(fake.machine, scope, [event]);
    }

    await fake.keysArrived([ROOM, 'S1']);

    const retried = dispatch.mock.calls[0]?.[0].events.map((event) => event.event_id);

    expect(retried).toHaveLength(MAX_TIMELINE_EVENTS);
    expect(retried).not.toContain('$e0');
  });

  it('holds an event once when it is decrypted twice', async () => {
    const { fake, scope, dispatch } = setup();
    await decryptRoomEvents(fake.machine, scope, [encrypted('$a', 'S1')]);
    await decryptRoomEvents(fake.machine, scope, [encrypted('$a', 'S1')]);

    await fake.keysArrived([ROOM, 'S1']);

    expect(dispatch.mock.calls[0]?.[0].events).toHaveLength(1);
  });

  it('registers one callback per machine', () => {
    const { fake, scope, dispatch } = setup();

    watchRoomKeys(fake.machine, scope.accountKey, dispatch);

    expect(fake.registered()).toBe(1);
  });
});

describe(decryptRoomEvents, () => {
  beforeEach(() => {
    vi.mocked(loadCrypto)
      .mockReset()
      .mockResolvedValue(CRYPTO as never);
  });

  it('passes events that are not encrypted through, the same objects', async () => {
    const { fake, scope } = setup();
    const plain = { ...encrypted('$p'), type: 'm.room.message' };

    const [event] = await decryptRoomEvents(fake.machine, scope, [plain]);

    expect(event).toBe(plain);
    expect(fake.decrypt).not.toHaveBeenCalled();
  });

  it('leaves an encrypted state event as it is', async () => {
    const { fake, scope } = setup();
    const state = { ...encrypted('$s'), state_key: '' };

    const [event] = await decryptRoomEvents(fake.machine, scope, [state]);

    expect(event).toBe(state);
  });
});
