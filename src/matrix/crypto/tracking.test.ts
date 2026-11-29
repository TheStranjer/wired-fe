/**
 * Tests for tracking the members of encrypted rooms (WFE-390): the first sync,
 * members who join later, no repeated calls for known users, a room that turns
 * encrypted, and a machine that is not there or refuses. The machine, the wasm
 * module and the sending are fakes; `tracking.full.test.ts` covers the full list.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { machineFor } from './machineOwner';
import { triggerOutgoing } from './outgoingTrigger';
import { trackMembers } from './tracking';
import { fakeMachine } from './trackingFakes';
import { ENCRYPTION, desk, member, sync } from '../../test/matrixTracking';
import { statusLines } from '../../test/refreshHarness';

/** Stand-ins for the library's user id: it must look like one. */
const fakes = vi.hoisted(() => {
  class UserId {
    readonly value: string;
    constructor(value: string) {
      if (!value.startsWith('@')) {
        throw new Error(`bad user id ${value}`);
      }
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

describe(trackMembers, () => {
  beforeEach(() => {
    vi.mocked(machineFor).mockReset();
    vi.mocked(triggerOutgoing).mockReset().mockResolvedValue(undefined);
  });

  it('tracks the joined and invited members of an encrypted room after the first sync, then sends', async () => {
    const { calls } = fakeMachine();
    const { deps, key, rooms } = desk(
      sync(
        ENCRYPTION,
        member('@lain:x', 'join'),
        member('@bob:x', 'join'),
        member('@navi:x', 'invite'),
        member('@eve:x', 'leave'),
      ),
    );

    await trackMembers(deps, key, rooms());

    expect(calls).toStrictEqual([['@lain:x', '@bob:x', '@navi:x']]);
    expect(triggerOutgoing).toHaveBeenCalledExactlyOnceWith(deps, key);
  });

  it('leaves the members of a room that is not encrypted alone', async () => {
    const { update } = fakeMachine();
    const { deps, key, rooms } = desk(sync(member('@bob:x', 'join')));

    await trackMembers(deps, key, rooms());

    expect(update).not.toHaveBeenCalled();
    expect(triggerOutgoing).not.toHaveBeenCalled();
  });

  it('adds members who join later and nobody else', async () => {
    const { calls } = fakeMachine();
    const { deps, key, rooms, apply } = desk(sync(ENCRYPTION, member('@bob:x', 'join')));
    await trackMembers(deps, key, rooms());

    apply(sync(member('@navi:x', 'join')));
    await trackMembers(deps, key, rooms());

    expect(calls).toStrictEqual([['@bob:x'], ['@navi:x']]);
    expect(triggerOutgoing).toHaveBeenCalledTimes(2);
  });

  it('makes no call and no sending when every member is known', async () => {
    const { calls } = fakeMachine();
    const { deps, key, rooms } = desk(sync(ENCRYPTION, member('@bob:x', 'join')));
    await trackMembers(deps, key, rooms());

    await trackMembers(deps, key, rooms());

    expect(calls).toHaveLength(1);
    expect(triggerOutgoing).toHaveBeenCalledTimes(1);
  });

  it('tracks the members of a room at once when its encryption event arrives', async () => {
    const { calls } = fakeMachine();
    const { deps, key, rooms, apply } = desk(
      sync(member('@bob:x', 'join'), member('@navi:x', 'invite')),
    );
    await trackMembers(deps, key, rooms());
    const before = calls.length;

    apply(sync(ENCRYPTION));
    await trackMembers(deps, key, rooms());

    expect(before).toBe(0);
    expect(calls).toStrictEqual([['@bob:x', '@navi:x']]);
  });

  it('does nothing without a machine', async () => {
    const { deps, key, rooms } = desk(sync(ENCRYPTION, member('@bob:x', 'join')));

    await trackMembers(deps, key, rooms());

    expect(triggerOutgoing).not.toHaveBeenCalled();
  });

  it('does nothing when the machine does not open', async () => {
    const { deps, key, rooms } = desk(sync(ENCRYPTION, member('@bob:x', 'join')));
    vi.mocked(machineFor).mockRejectedValue(new Error('locked'));

    await trackMembers(deps, key, rooms());

    expect(triggerOutgoing).not.toHaveBeenCalled();
  });

  it('skips a user id the library rejects, and does not offer it again', async () => {
    const { calls } = fakeMachine();
    const { deps, key, rooms } = desk(
      sync(ENCRYPTION, member('@bob:x', 'join'), member('broken', 'join')),
    );

    await trackMembers(deps, key, rooms());
    await trackMembers(deps, key, rooms());

    expect(calls).toStrictEqual([['@bob:x']]);
  });

  it('says once that the machine refused, and offers the users again next time', async () => {
    const { calls, update } = fakeMachine();
    update.mockRejectedValue(new Error('store gone'));
    const { deps, key, rooms, actions } = desk(sync(ENCRYPTION, member('@bob:x', 'join')));

    await trackMembers(deps, key, rooms());
    await trackMembers(deps, key, rooms());

    expect(update).toHaveBeenCalledTimes(2);
    expect(calls).toStrictEqual([]);
    expect(triggerOutgoing).not.toHaveBeenCalled();
    expect(statusLines(actions)).toStrictEqual([
      'The devices of the members of the encrypted rooms of @lain@wired.example could not be tracked: Error: store gone',
    ]);
  });

  it('names the account key in that line when the account is gone', async () => {
    const { update } = fakeMachine();
    update.mockRejectedValue(new Error('x'));
    const { deps, rooms, actions } = desk(sync(ENCRYPTION, member('@bob:x', 'join')));

    await trackMembers(deps, 'gone', rooms());

    expect(statusLines(actions)).toStrictEqual([
      'The devices of the members of the encrypted rooms of @gone could not be tracked: Error: x',
    ]);
  });
});
