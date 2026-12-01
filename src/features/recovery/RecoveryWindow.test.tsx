/**
 * Tests for the recovery window (WFE-392): the status of an account that has
 * recovery (and that its key is never shown again), the offer for one that has
 * none, a setup that fails and is tried again, a window that has no account or
 * no Matrix, and that focus follows the stages.
 */
import { act, cleanup, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { windowKind } from './windowKind';
import { pendingRecoveryKey, recoveryStatus } from '../../matrix/crypto/recovery';
import { startRecovery } from '../../matrix/crypto/recoveryStart';
import { initialAppState } from '../../state/appState';
import { openKinds, press, showRecovery, showUnknownWindow } from '../../test/recoveryHarness';
import type { WindowState } from '../../windows/model';

vi.mock(import('../../matrix/crypto/recovery'), () => ({
  recoveryStatus: vi.fn(),
  pendingRecoveryKey: vi.fn(),
  acknowledgeRecovery: vi.fn(),
}));
vi.mock(import('../../matrix/crypto/recoveryStart'), () => ({ startRecovery: vi.fn() }));

/** Shows lain's recovery window; {@link detected} false leaves her instance without Matrix. */
function show(detected = true): void {
  showRecovery(windowKind.Component, detected);
}

describe('the recovery window', () => {
  beforeEach(() => {
    vi.mocked(recoveryStatus).mockReset().mockResolvedValue({ kind: 'none' });
    vi.mocked(pendingRecoveryKey).mockReset().mockReturnValue(null);
    vi.mocked(startRecovery).mockReset().mockResolvedValue(null);
  });

  it('asks the account while it checks', async () => {
    show();

    expect(screen.getByText('Checking your recovery…')).toBeVisible();

    await screen.findByText(/Recovery is not set up/u);

    expect(recoveryStatus).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ baseUrl: 'https://wired.example' }),
      '@lain:wired.example',
    );
  });

  it('ignores the answer of a window that is gone', async () => {
    let answer: (status: { kind: 'none' }) => void = () => undefined;
    vi.mocked(recoveryStatus).mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    show();
    cleanup();

    await act(async () => {
      answer({ kind: 'none' });
      await Promise.resolve();
    });

    expect(screen.queryByRole('button', { name: 'Set up recovery' })).toBeNull();
  });

  it('shows the status of an account that has recovery, and never its key', async () => {
    vi.mocked(recoveryStatus).mockResolvedValue({ kind: 'exists', keyId: 'abc123' });

    show();

    const status = await screen.findByText('Recovery is set up. Secret storage key id: abc123');

    expect(status).toBeVisible();
    expect(screen.getByText(/cannot be shown again/u)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Set up recovery' })).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(startRecovery).not.toHaveBeenCalled();
  });

  it('closes from the status', async () => {
    vi.mocked(recoveryStatus).mockResolvedValue({ kind: 'exists', keyId: 'abc123' });
    show();
    await screen.findByText(/Secret storage key id/u);

    press('Close');

    expect(openKinds()).toBe('status');
  });

  it('says so when the account cannot be asked', async () => {
    vi.mocked(recoveryStatus).mockResolvedValue({ kind: 'error' });

    show();

    const line = await screen.findByText('Recovery is not available for this account.');

    expect(line).toBeVisible();
  });

  it('says so when the instance has no Matrix, without asking', () => {
    show(false);

    expect(screen.getByText('Recovery is not available for this account.')).toBeVisible();
    expect(recoveryStatus).not.toHaveBeenCalled();
  });

  it('offers to set recovery up, and Not now closes the window', async () => {
    show();
    await screen.findByRole('button', { name: 'Set up recovery' });

    press('Not now');

    expect(openKinds()).toBe('status');
    expect(startRecovery).not.toHaveBeenCalled();
  });

  it('says it failed and tries again', async () => {
    show();
    await screen.findByRole('button', { name: 'Set up recovery' });

    press('Set up recovery');

    const failed = await screen.findByText(/Recovery could not be set up/u);

    expect(failed).toBeVisible();

    vi.mocked(startRecovery).mockResolvedValue('AAAA BBBB');
    press('Try again');

    const shown = await screen.findByText('AAAA BBBB');

    expect(shown).toBeVisible();
    expect(startRecovery).toHaveBeenCalledTimes(2);
  });

  it('shows the wait while it sets up', async () => {
    show();
    await screen.findByRole('button', { name: 'Set up recovery' });
    vi.mocked(startRecovery).mockReturnValue(new Promise(() => undefined));

    press('Set up recovery');

    expect(screen.getByText('Setting up recovery…')).toBeVisible();
  });

  it('closes when it fails and the reader gives up', async () => {
    show();
    await screen.findByRole('button', { name: 'Set up recovery' });
    press('Set up recovery');
    await screen.findByText(/Recovery could not be set up/u);

    press('Close');

    expect(openKinds()).toBe('status');
  });

  it('takes focus when it opens and when its stage changes', async () => {
    show();

    expect(screen.getByRole('region', { name: 'Recovery' })).toHaveFocus();

    await screen.findByRole('button', { name: 'Set up recovery' });
    screen.getByRole('button', { name: 'Set up recovery' }).focus();
    press('Set up recovery');

    await waitFor(() => {
      expect(screen.getByRole('region', { name: 'Recovery' })).toHaveFocus();
    });
  });

  it('leaves focus alone when it opened in the background', async () => {
    showRecovery(windowKind.Component, true, true);
    await screen.findByRole('button', { name: 'Set up recovery' });

    expect(screen.getByRole('region', { name: 'Recovery' })).not.toHaveFocus();
  });

  it('is titled by its window', () => {
    const win: WindowState = {
      id: 'recovery:acct:-',
      ref: { kind: 'recovery', accountKey: 'acct', target: null },
      title: 'recovery',
      unread: 0,
      highlight: false,
      display: {},
    };

    expect(windowKind.topic(win, initialAppState())).toBe('recovery');
  });

  it('says it has no account when its window is gone, and closes', () => {
    showUnknownWindow(windowKind.Component);

    expect(screen.getByText('This recovery window has no account.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Close' })).toBeVisible();
  });
});
