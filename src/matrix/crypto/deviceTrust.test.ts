/**
 * Tests the trust of an account's own devices as the machine says it (WFE-402):
 * one entry per device, nothing when the machine is not open or cannot say.
 * The machine and the wasm module are fakes.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { deviceTrust } from './deviceTrust';
import { machineOf } from './verificationFlow';
import type { OlmMachine } from '../../crypto/machine';

vi.mock(import('./verificationFlow'), () => ({ machineOf: vi.fn() }));
vi.mock(import('../../crypto/load'), () => ({
  loadCrypto: vi.fn(
    async () =>
      await Promise.resolve({
        UserId: class {
          readonly value: string;

          constructor(value: string) {
            this.value = value;
          }
        },
      } as never),
  ),
}));

/** A device the fake machine lists: its id and whether cross-signing vouches for it. */
function device(id: string, trusted: boolean): unknown {
  return { deviceId: { toString: () => id }, isCrossSigningTrusted: () => trusted };
}

/** A machine whose `getUserDevices` answers {@link devices}. */
function machineWith(devices: readonly unknown[]): {
  readonly machine: OlmMachine;
  readonly getUserDevices: ReturnType<typeof vi.fn>;
} {
  const getUserDevices = vi.fn(async () => await Promise.resolve({ devices: () => devices }));
  return { machine: { getUserDevices } as unknown as OlmMachine, getUserDevices };
}

describe(deviceTrust, () => {
  beforeEach(() => {
    vi.mocked(machineOf).mockReset();
  });

  it('maps each device id to whether cross-signing trusts it', async () => {
    const { machine, getUserDevices } = machineWith([device('OWN', false), device('PHONE', true)]);
    vi.mocked(machineOf).mockResolvedValue(machine);

    const trust = await deviceTrust('acct', '@lain:wired.example');

    expect([...(trust ?? [])]).toStrictEqual([
      ['OWN', false],
      ['PHONE', true],
    ]);
    expect(getUserDevices).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ value: '@lain:wired.example' }),
    );
  });

  it('says nothing while the machine is not open', async () => {
    vi.mocked(machineOf).mockResolvedValue(null);

    await expect(deviceTrust('acct', '@lain:wired.example')).resolves.toBeNull();
  });

  it('says nothing when the machine cannot list the devices', async () => {
    vi.mocked(machineOf).mockRejectedValue(new Error('closed'));

    await expect(deviceTrust('acct', '@lain:wired.example')).resolves.toBeNull();
  });
});
