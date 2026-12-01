/**
 * Tests for the verify-this-device window (WFE-396): the choice between the
 * recovery key and another device, only the second when the account has no
 * secret storage, a device that is verified already, a window that has no
 * account or no Matrix, and that focus follows the stages. What follows from
 * the choice is in ./VerifyDeviceWindow.unlock.test.tsx.
 */
import { act, cleanup, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { windowKind } from './windowKind';
import { crossSigningState } from '../../matrix/crypto/crossSigningStore';
import { recoveryStatus } from '../../matrix/crypto/recovery';
import { startUnlock } from '../../matrix/crypto/recoveryStart';
import { initialAppState } from '../../state/appState';
import {
  openKinds,
  press,
  showChoice,
  showUnknownWindow,
  showVerifyDevice,
} from '../../test/verifyDeviceHarness';
import type { WindowState } from '../../windows/model';

vi.mock(import('../../matrix/crypto/crossSigningStore'), () => ({
  crossSigningState: vi.fn(),
  onCrossSigningChange: vi.fn(),
  setCrossSigningState: vi.fn(),
}));
vi.mock(import('../../matrix/crypto/recovery'), () => ({ recoveryStatus: vi.fn() }));
vi.mock(import('../../matrix/crypto/recoveryStart'), () => ({ startUnlock: vi.fn() }));

describe('the verify-this-device window', () => {
  beforeEach(() => {
    vi.mocked(crossSigningState).mockReset().mockReturnValue('needsVerification');
    vi.mocked(recoveryStatus).mockReset().mockResolvedValue({ kind: 'exists', keyId: 'k1' });
    vi.mocked(startUnlock).mockReset().mockResolvedValue('unlocked');
  });

  it('asks the account while it checks, then offers the key and another device', async () => {
    showVerifyDevice(windowKind.Component);

    expect(screen.getByText('Checking your recovery…')).toBeVisible();

    await screen.findByRole('button', { name: 'Use your recovery key' });

    expect(screen.getByRole('button', { name: 'Verify with another device' })).toBeVisible();
    expect(screen.getByText(/This device is not verified yet/u)).toBeVisible();
    expect(recoveryStatus).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ baseUrl: 'https://wired.example' }),
      '@lain:wired.example',
    );
  });

  it('offers only another device when the account has no secret storage', async () => {
    vi.mocked(recoveryStatus).mockResolvedValue({ kind: 'none' });

    await showChoice(windowKind.Component);

    expect(screen.queryByRole('button', { name: 'Use your recovery key' })).toBeNull();
    expect(screen.getByText(/Recovery is not set up for this account/u)).toBeVisible();
  });

  it('still offers the key when the account cannot be asked', async () => {
    vi.mocked(recoveryStatus).mockResolvedValue({ kind: 'error' });

    await showChoice(windowKind.Component);

    expect(screen.getByRole('button', { name: 'Use your recovery key' })).toBeVisible();
  });

  it('says so, and offers Close, when this device is verified already', () => {
    vi.mocked(crossSigningState).mockReturnValue('ready');

    showVerifyDevice(windowKind.Component);
    press('Close');

    expect(openKinds()).toBe('status');
  });

  it('keeps saying the device is verified when the check answers late', async () => {
    vi.mocked(crossSigningState).mockReturnValue('ready');
    showVerifyDevice(windowKind.Component);

    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByText('This device is verified.')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Use your recovery key' })).toBeNull();
  });

  it('ignores the answer of a window that is gone', async () => {
    let answer: (status: { kind: 'none' }) => void = () => undefined;
    vi.mocked(recoveryStatus).mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    showVerifyDevice(windowKind.Component);
    cleanup();

    await act(async () => {
      answer({ kind: 'none' });
      await Promise.resolve();
    });

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('closes from the choice', async () => {
    await showChoice(windowKind.Component);

    press('Close');

    expect(openKinds()).toBe('status');
    expect(startUnlock).not.toHaveBeenCalled();
  });

  it('says so when the instance has no Matrix, without asking', () => {
    showVerifyDevice(windowKind.Component, false);

    expect(screen.getByText('This device cannot be verified for this account.')).toBeVisible();
    expect(recoveryStatus).not.toHaveBeenCalled();
  });

  it('takes focus when it opens and when its stage changes', async () => {
    await showChoice(windowKind.Component);

    expect(screen.getByRole('region', { name: 'Verify this device' })).toHaveFocus();

    screen.getByRole('button', { name: 'Use your recovery key' }).focus();
    press('Use your recovery key');

    await waitFor(() => {
      expect(screen.getByRole('region', { name: 'Verify this device' })).toHaveFocus();
    });
  });

  it('leaves focus alone when it opened in the background', () => {
    showVerifyDevice(windowKind.Component, true, true);

    expect(screen.getByRole('region', { name: 'Verify this device' })).not.toHaveFocus();
  });

  it('is titled by its window', () => {
    const win: WindowState = {
      id: 'verifyDevice:acct:-',
      ref: { kind: 'verifyDevice', accountKey: 'acct', target: null },
      title: 'verify this device',
      unread: 0,
      highlight: false,
      display: {},
    };

    expect(windowKind.topic(win, initialAppState())).toBe('verify this device');
  });

  it('says it has no account when its window is gone, and closes', () => {
    showUnknownWindow(windowKind.Component);

    expect(screen.getByText('This verification window has no account.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Close' })).toBeVisible();
  });
});
