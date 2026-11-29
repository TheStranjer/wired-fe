/**
 * Tests for `ensureFullMembers` (WFE-390): the full member list is fetched only
 * when the roster is partial, stored in the app state, its members tracked, and
 * one fetch is shared by concurrent callers. The machine, the wasm module, the
 * sending and the `/members` call are fakes.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { machineFor } from './machineOwner';
import { triggerOutgoing } from './outgoingTrigger';
import { ensureFullMembers } from './tracking';
import { fakeMachine } from './trackingFakes';
import { getRoomMembers } from '../../api/matrix/members';
import { ok } from '../../lib/result';
import { matrixSetup } from '../../test/matrixSession';
import { ENCRYPTION, desk, member, sync } from '../../test/matrixTracking';
import { statusLines } from '../../test/refreshHarness';

/** Stand-ins for the library's user id. */
const fakes = vi.hoisted(() => {
  class UserId {
    readonly value: string;
    constructor(value: string) {
      this.value = value;
    }
  }
  return { UserId };
});

vi.mock(import('../../crypto/load'), () => ({
  loadCrypto: vi.fn(async () => await Promise.resolve(fakes as never)),
}));
vi.mock(import('./machineOwner'), () => ({
  startMachine: vi.fn(),
  startedKeys: vi.fn(),
  stopMachine: vi.fn(),
  forgetCryptoStore: vi.fn(),
  machineFor: vi.fn(),
  machineStateFor: vi.fn(),
}));
vi.mock(import('./outgoingTrigger'), () => ({ triggerOutgoing: vi.fn() }));
vi.mock(import('../../api/matrix/members'), () => ({
  getRoomMembers: vi.fn(),
  getJoinedMembers: vi.fn(),
}));

/** The `/members` answer: the member events of {@link members}. */
function serve(...members: Record<string, unknown>[]): void {
  vi.mocked(getRoomMembers).mockResolvedValue(
    ok(members.map((event) => ({ ...event, room_id: '!r:x' })) as never),
  );
}

describe(ensureFullMembers, () => {
  beforeEach(() => {
    vi.mocked(machineFor).mockReset();
    vi.mocked(triggerOutgoing).mockReset().mockResolvedValue(undefined);
    vi.mocked(getRoomMembers).mockReset();
  });

  it('fetches the full list of a partial room, stores it and tracks its members', async () => {
    const { calls } = fakeMachine();
    const { deps, key, actions, rooms } = desk(sync(ENCRYPTION, member('@bob:x', 'join')));
    serve(member('@bob:x', 'join'), member('@navi:x', 'join'), member('@eve:x', 'leave'));

    const full = await ensureFullMembers(key, '!r:x', deps);

    expect(full).toBe(true);
    expect(getRoomMembers).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ accountKey: key }),
      { roomId: '!r:x' },
    );
    expect(actions.map((action) => action.type)).toContain('matrixMembers');
    expect(rooms().get('!r:x')?.members.complete).toBe(true);
    expect(calls).toStrictEqual([['@bob:x', '@navi:x']]);
  });

  it('fetches nothing when the list is already complete', async () => {
    const { deps, key } = desk(sync(member('@bob:x', 'join')));
    serve(member('@bob:x', 'join'));
    await ensureFullMembers(key, '!r:x', deps);
    vi.mocked(getRoomMembers).mockClear();

    const full = await ensureFullMembers(key, '!r:x', deps);

    expect(full).toBe(true);
    expect(getRoomMembers).not.toHaveBeenCalled();
  });

  it('shares one fetch between callers who ask while it runs', async () => {
    const { deps, key } = desk(sync(member('@bob:x', 'join')));
    serve(member('@bob:x', 'join'));

    const both = await Promise.all([
      ensureFullMembers(key, '!r:x', deps),
      ensureFullMembers(key, '!r:x', deps),
    ]);

    expect(both).toStrictEqual([true, true]);
    expect(getRoomMembers).toHaveBeenCalledTimes(1);
  });

  it('is false for a room the account is not in', async () => {
    const { deps, key } = desk();

    await expect(ensureFullMembers(key, '!gone:x', deps)).resolves.toBe(false);
    expect(getRoomMembers).not.toHaveBeenCalled();
  });

  it('is false, and says why, when the list does not come', async () => {
    const { deps, key, actions } = desk(sync(member('@bob:x', 'join')));
    vi.mocked(getRoomMembers).mockResolvedValue({
      ok: false,
      error: { kind: 'network', message: 'down' },
    });

    const full = await ensureFullMembers(key, '!r:x', deps);

    expect(full).toBe(false);
    expect(statusLines(actions)).toHaveLength(1);
    expect(actions.map((action) => action.type)).not.toContain('matrixMembers');
  });

  it('is false when the account has no Matrix session', async () => {
    const made = matrixSetup(false);
    made.deps.dispatch({
      type: 'matrixSynced',
      accountKey: made.key,
      response: sync(member('@bob:x', 'join')),
    });

    await expect(ensureFullMembers(made.key, '!r:x', made.deps)).resolves.toBe(false);
    expect(getRoomMembers).not.toHaveBeenCalled();
  });
});
