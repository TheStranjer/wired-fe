/**
 * Tests for how the cross-signing setup fails and for the state of an account
 * and its subscription (WFE-384). The machine, the senders and the library
 * loader are fakes.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { crossSigningState, onCrossSigningChange, setupCrossSigning } from './crossSigning';
import { sendRequest } from './outgoingSenders';
import { uploadDeviceSigning } from '../../api/matrix/crossSigning';
import { loadCrypto } from '../../crypto/load';
import {
  ANSWER,
  FAILED,
  FakeUserId,
  SESSION,
  UPLOADED,
  type FakeCrossSigningMachine,
  machine,
} from '../../test/crossSigningFakes';

vi.mock(import('./outgoingSenders'), () => ({ sendRequest: vi.fn() }));
vi.mock(import('../../api/matrix/crossSigning'), () => ({
  uploadDeviceSigning: vi.fn(),
  uploadSignatures: vi.fn(),
}));
vi.mock(import('../../crypto/load'), () => ({ loadCrypto: vi.fn() }));

let counter = 0;

/** Runs the setup of an account over {@link made}, a fresh one unless {@link accountKey} is given; returns its key. */
async function run(made: FakeCrossSigningMachine, accountKey?: string): Promise<string> {
  counter += 1;
  const key = accountKey ?? `state-${String(counter)}`;
  await setupCrossSigning({
    accountKey: key,
    userId: '@lain:wired.example',
    machine: made.machine,
    session: SESSION,
  });
  return key;
}

/** Gives every fake its everyday answer again. */
function resetFakes(): void {
  vi.mocked(sendRequest).mockReset().mockResolvedValue(ANSWER);
  vi.mocked(uploadDeviceSigning).mockReset().mockResolvedValue(UPLOADED);
  vi.mocked(loadCrypto)
    .mockReset()
    .mockResolvedValue({ UserId: FakeUserId } as never);
}

describe('a setup that fails', () => {
  beforeEach(resetFakes);

  it('is an error when the query does not get through', async () => {
    const made = machine();
    vi.mocked(sendRequest).mockResolvedValue(FAILED);

    const key = await run(made);

    expect(made.fake['bootstrapCrossSigning']).not.toHaveBeenCalled();
    expect(crossSigningState(key)).toBe('error');
  });

  it('is an error when the query is of a type nobody sends', async () => {
    vi.mocked(sendRequest).mockResolvedValue(null);

    expect(crossSigningState(await run(machine()))).toBe('error');
  });

  it('is an error when the query has no id to mark', async () => {
    const made = machine({ queryKeysForUsers: vi.fn().mockReturnValue({ type: 1, body: '{}' }) });

    expect(crossSigningState(await run(made))).toBe('error');
    expect(made.fake['markRequestAsSent']).not.toHaveBeenCalled();
  });

  it('is an error when the signing keys upload fails', async () => {
    vi.mocked(uploadDeviceSigning).mockResolvedValue(FAILED);

    expect(crossSigningState(await run(machine()))).toBe('error');
  });

  it('is an error when the signature upload fails', async () => {
    vi.mocked(sendRequest).mockResolvedValueOnce(ANSWER).mockResolvedValueOnce(FAILED);

    expect(crossSigningState(await run(machine()))).toBe('error');
  });

  it('is an error when the machine throws', async () => {
    const made = machine({ getIdentity: vi.fn().mockRejectedValue(new Error('boom')) });

    expect(crossSigningState(await run(made))).toBe('error');
  });
});

describe('the state of an account', () => {
  beforeEach(resetFakes);

  it('is unknown before the setup ran', () => {
    expect(crossSigningState('never-set-up')).toBe('unknown');
  });

  it('tells a subscriber the state the setup reached', async () => {
    const heard = vi.fn();
    const stop = onCrossSigningChange(heard);

    const key = await run(machine());
    stop();

    expect(heard).toHaveBeenCalledExactlyOnceWith(key, 'ready');
  });

  it('tells nothing to a subscriber that stopped', async () => {
    const heard = vi.fn();
    onCrossSigningChange(heard)();

    await run(machine());

    expect(heard).not.toHaveBeenCalled();
  });

  it('tells the other subscribers when one throws', async () => {
    const heard = vi.fn();
    const stopBroken = onCrossSigningChange(() => {
      throw new Error('broken');
    });
    const stop = onCrossSigningChange(heard);

    const key = await run(machine());
    stopBroken();
    stop();

    expect(heard).toHaveBeenCalledExactlyOnceWith(key, 'ready');
  });

  it('goes back to unknown for a new machine and says the next state again', async () => {
    const key = await run(machine());
    const heard = vi.fn();
    const stop = onCrossSigningChange(heard);

    await run(machine({ getIdentity: vi.fn().mockResolvedValue({}) }), key);
    stop();

    expect(heard.mock.calls).toStrictEqual([
      [key, 'unknown'],
      [key, 'ready'],
    ]);
  });
});
