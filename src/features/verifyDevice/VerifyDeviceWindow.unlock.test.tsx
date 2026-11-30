/**
 * Tests for what the verify-this-device window does with the choice (WFE-396):
 * the field for the recovery key and each way an unlock can end, the key never
 * kept in the field, and another device opening the verification or saying why
 * it cannot.
 */
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { windowKind } from './windowKind';
import { crossSigningState } from '../../matrix/crypto/crossSigningStore';
import { recoveryStatus } from '../../matrix/crypto/recovery';
import { startUnlock } from '../../matrix/crypto/recoveryStart';
import { startVerify, verifyRefusal } from '../../matrix/verifyStarter';
import { field, openKinds, press, showChoice, submitKey } from '../../test/verifyDeviceHarness';

vi.mock(import('../../matrix/crypto/crossSigningStore'), () => ({
  crossSigningState: vi.fn(),
  onCrossSigningChange: vi.fn(),
  setCrossSigningState: vi.fn(),
}));
vi.mock(import('../../matrix/crypto/recovery'), () => ({ recoveryStatus: vi.fn() }));
vi.mock(import('../../matrix/crypto/recoveryStart'), () => ({ startUnlock: vi.fn() }));
vi.mock(import('../../matrix/verifyStarter'), () => ({
  startVerify: vi.fn(),
  verifyRefusal: vi.fn(),
}));

describe('the verify-this-device window, once the reader chose', () => {
  beforeEach(() => {
    vi.mocked(crossSigningState).mockReset().mockReturnValue('needsVerification');
    vi.mocked(recoveryStatus).mockReset().mockResolvedValue({ kind: 'exists', keyId: 'k1' });
    vi.mocked(startUnlock).mockReset().mockResolvedValue('unlocked');
    vi.mocked(verifyRefusal).mockReset().mockReturnValue(null);
    vi.mocked(startVerify)
      .mockReset()
      .mockResolvedValue({ ok: true, sessionId: 's1', user: '@lain:wired.example' });
  });

  it('verifies with the recovery key and says the device is verified', async () => {
    const key = await showChoice(windowKind.Component);
    press('Use your recovery key');

    fireEvent.change(field(), { target: { value: 'EsTc 1234' } });
    press('Unlock');

    const done = await screen.findByText('This device is verified.');

    expect(done).toBeVisible();
    expect(startUnlock).toHaveBeenCalledExactlyOnceWith(
      key,
      expect.objectContaining({ baseUrl: 'https://wired.example' }),
      { userId: '@lain:wired.example', text: 'EsTc 1234' },
    );

    press('Close');

    expect(openKinds()).toBe('status');
  });

  it('shows the wait while the key is used', async () => {
    vi.mocked(startUnlock).mockReturnValue(new Promise(() => undefined));

    await submitKey(windowKind.Component, 'some key');

    expect(screen.getByText('Verifying this device…')).toBeVisible();
  });

  it('keeps Unlock off until something is typed', async () => {
    await showChoice(windowKind.Component);
    press('Use your recovery key');

    expect(screen.getByRole('button', { name: 'Unlock' })).toBeDisabled();

    fireEvent.change(field(), { target: { value: '  ' } });

    expect(screen.getByRole('button', { name: 'Unlock' })).toBeDisabled();
  });

  it('shows one error for a bad format and does not keep what was typed', async () => {
    vi.mocked(startUnlock).mockResolvedValue('badFormat');

    await submitKey(windowKind.Component, 'nonsense');

    const problem = await screen.findByRole('alert');

    expect(problem).toHaveTextContent('That is not a recovery key. Check it for typing mistakes.');
    expect(field()).toHaveValue('');
  });

  it("says that a wrong key doesn't match", async () => {
    vi.mocked(startUnlock).mockResolvedValue('wrongKey');

    await submitKey(windowKind.Component, 'EsTc 1234');

    const problem = await screen.findByRole('alert');

    expect(problem).toHaveTextContent("That recovery key doesn't match");
  });

  it('says it could not verify when the unlock failed', async () => {
    vi.mocked(startUnlock).mockResolvedValue('failed');

    await submitKey(windowKind.Component, 'EsTc 1234');

    const problem = await screen.findByRole('alert');

    expect(problem).toHaveTextContent(/could not be verified/u);
  });

  it('falls back to another device when the account turns out to have no storage', async () => {
    vi.mocked(startUnlock).mockResolvedValue('noStorage');

    await submitKey(windowKind.Component, 'EsTc 1234');

    const line = await screen.findByText(/Recovery is not set up for this account/u);

    expect(line).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Use your recovery key' })).toBeNull();
  });

  it('goes back from the field to the choice', async () => {
    await showChoice(windowKind.Component);
    press('Use your recovery key');

    press('Back');

    expect(screen.getByRole('button', { name: 'Use your recovery key' })).toBeVisible();
  });

  it('starts a verification with another device and hands over to its window', async () => {
    const key = await showChoice(windowKind.Component);

    press('Verify with another device');

    await waitFor(() => {
      expect(openKinds()).toBe('status verification');
    });

    expect(startVerify).toHaveBeenCalledExactlyOnceWith(key, { kind: 'own', deviceId: null });
  });

  it('says why another device cannot be asked, and starts nothing', async () => {
    vi.mocked(verifyRefusal).mockReturnValue('Encryption is active in another tab');
    await showChoice(windowKind.Component);

    press('Verify with another device');

    expect(screen.getByText('Encryption is active in another tab')).toBeVisible();
    expect(startVerify).not.toHaveBeenCalled();
    expect(openKinds()).toBe('status verifyDevice');
  });

  it('says why a verification did not start', async () => {
    vi.mocked(startVerify).mockResolvedValue({ ok: false, message: 'Could not ask' });
    await showChoice(windowKind.Component);

    press('Verify with another device');

    const line = await screen.findByText('Could not ask');

    expect(line).toBeVisible();
    expect(openKinds()).toBe('status verifyDevice');
  });

  it('keeps the field when a late refusal arrives', async () => {
    let answer: (started: { ok: false; message: string }) => void = () => undefined;
    vi.mocked(startVerify).mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    await showChoice(windowKind.Component);
    press('Verify with another device');
    press('Use your recovery key');

    await act(async () => {
      answer({ ok: false, message: 'Could not ask' });
      await Promise.resolve();
    });

    expect(field()).toBeVisible();
    expect(screen.queryByText('Could not ask')).toBeNull();
  });
});
