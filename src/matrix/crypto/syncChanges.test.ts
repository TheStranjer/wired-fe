/**
 * Tests for handing a sync response's encryption sections to the Olm machine:
 * the arguments of `receiveSyncChanges` from a fixture sync, the decrypted
 * to-device events going to subscribers, the sending being triggered after it,
 * and malformed sections reported once and skipped. The machine and the wasm
 * module are fakes.
 */
import * as v from 'valibot';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { receiveChanges } from './syncChanges';
import { onToDeviceEvents } from './toDeviceEvents';
import { SyncResponseSchema } from '../../api/schemas/matrix/sync';
import type { OlmMachine } from '../../crypto/machine';

/** Stand-ins for the library's classes: a user id must look like one. */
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
  class DeviceLists {
    readonly changed: UserId[];
    readonly left: UserId[];
    constructor(changed: UserId[] = [], left: UserId[] = []) {
      this.changed = changed;
      this.left = left;
    }
  }
  return { UserId, DeviceLists };
});

vi.mock(import('../../crypto/load'), () => ({
  loadCrypto: vi.fn(async () => await Promise.resolve(fakes as never)),
}));

const TO_DEVICE = [
  {
    type: 'm.room.encrypted',
    sender: '@bob:x',
    content: { algorithm: 'm.olm.v1.curve25519-aes-sha2' },
  },
];

/** A parsed response with the encryption sections of a typical sync. */
function sync(extra: Record<string, unknown> = {}): ReturnType<typeof parse> {
  return parse({
    next_batch: 's1',
    to_device: { events: TO_DEVICE },
    device_lists: { changed: ['@bob:x'], left: ['@eve:x'] },
    device_one_time_keys_count: { signed_curve25519: 42 },
    device_unused_fallback_key_types: ['signed_curve25519'],
    ...extra,
  });
}

/** Parses a wire body. */
function parse(body: unknown) {
  return v.parse(SyncResponseSchema, body);
}

/** A machine whose `receiveSyncChanges` answers {@link decrypted}. */
function fakeMachine(decrypted: unknown[] = []): {
  machine: OlmMachine;
  receive: ReturnType<typeof vi.fn<OlmMachine['receiveSyncChanges']>>;
} {
  const receive = vi.fn<OlmMachine['receiveSyncChanges']>(
    async () => await Promise.resolve(decrypted as never),
  );
  return { machine: { receiveSyncChanges: receive } as unknown as OlmMachine, receive };
}

describe(receiveChanges, () => {
  const report = vi.fn();
  const trigger = vi.fn(async () => {
    await Promise.resolve();
  });
  const hooks = { report, trigger };

  beforeEach(() => {
    report.mockClear();
    trigger.mockClear();
  });

  it('passes the raw to-device JSON, the device lists, the key counts and the fallback key types', async () => {
    const { machine, receive } = fakeMachine();

    await receiveChanges(machine, { accountKey: 'acct', response: sync() }, hooks);

    expect(receive).toHaveBeenCalledExactlyOnceWith(
      JSON.stringify(TO_DEVICE),
      expect.objectContaining({
        changed: [expect.objectContaining({ value: '@bob:x' })],
        left: [expect.objectContaining({ value: '@eve:x' })],
      }),
      new Map([['signed_curve25519', 42]]),
      new Set(['signed_curve25519']),
    );
  });

  it('passes empty sections for a response without any', async () => {
    const { machine, receive } = fakeMachine();

    await receiveChanges(
      machine,
      { accountKey: 'acct', response: parse({ next_batch: 's1' }) },
      hooks,
    );

    expect(receive).toHaveBeenCalledWith(
      '[]',
      expect.objectContaining({ changed: [], left: [] }),
      new Map(),
      new Set(),
    );
  });

  it('triggers the sending after the machine has taken the changes', async () => {
    const order: string[] = [];
    const { machine, receive } = fakeMachine();
    receive.mockImplementation(async () => {
      order.push('receive');
      return await Promise.resolve([] as never);
    });
    trigger.mockImplementationOnce(async () => {
      order.push('trigger');
      await Promise.resolve();
    });

    await receiveChanges(machine, { accountKey: 'acct', response: sync() }, hooks);

    expect(order).toStrictEqual(['receive', 'trigger']);
  });

  it('hands the decrypted to-device events to the subscribers of the account', async () => {
    const decrypted = [{ type: 'm.key.verification.request' }];
    const { machine } = fakeMachine(decrypted);
    const listener = vi.fn();
    const off = onToDeviceEvents(listener);

    await receiveChanges(machine, { accountKey: 'acct', response: sync() }, hooks);
    off();

    expect(listener).toHaveBeenCalledExactlyOnceWith({ accountKey: 'acct', events: decrypted });
  });

  it('skips a malformed device list section, reports it once, and goes on', async () => {
    const { machine, receive } = fakeMachine();
    const bad = sync({ device_lists: { changed: ['not-a-user'] } });

    await receiveChanges(machine, { accountKey: 'acct', response: bad }, hooks);
    await receiveChanges(machine, { accountKey: 'acct', response: bad }, hooks);

    expect(receive).toHaveBeenCalledTimes(2);
    expect(receive.mock.calls[0]?.[1]).toStrictEqual(new fakes.DeviceLists());
    expect(trigger).toHaveBeenCalledTimes(2);
    expect(report).toHaveBeenCalledExactlyOnceWith({
      kind: 'device_lists',
      message: 'Error: bad user id not-a-user',
    });
  });

  it('reports a machine that refuses the changes once, and does not throw or trigger', async () => {
    const { machine, receive } = fakeMachine();
    receive.mockRejectedValue(new Error('closed'));

    await receiveChanges(machine, { accountKey: 'acct', response: sync() }, hooks);
    await receiveChanges(machine, { accountKey: 'acct', response: sync() }, hooks);

    expect(trigger).not.toHaveBeenCalled();
    expect(report).toHaveBeenCalledExactlyOnceWith({ kind: 'machine', message: 'Error: closed' });
  });
});
