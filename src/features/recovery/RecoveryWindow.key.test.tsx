/**
 * Tests for the recovery key as the window shows it (WFE-392): the key shown
 * once after the setup, Copy and Download (a `.txt` made from a blob), and the
 * forced acknowledgement: Close stays off until "I have saved it" is ticked,
 * and closing forgets the key. A key made earlier and not yet acknowledged is
 * shown again when the window reopens.
 */
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { windowKind } from './windowKind';
import {
  acknowledgeRecovery,
  pendingRecoveryKey,
  recoveryStatus,
} from '../../matrix/crypto/recovery';
import { startRecovery } from '../../matrix/crypto/recoveryStart';
import { stubObjectUrls } from '../../test/matrixMedia';
import { openKinds, press, showRecovery } from '../../test/recoveryHarness';

vi.mock(import('../../matrix/crypto/recovery'), () => ({
  recoveryStatus: vi.fn(),
  pendingRecoveryKey: vi.fn(),
  acknowledgeRecovery: vi.fn(),
}));
vi.mock(import('../../matrix/crypto/recoveryStart'), () => ({ startRecovery: vi.fn() }));

const RECOVERY_KEY = 'EsTc 4Ykd WqB4 vEwo';

/** Shows the window with a recovery just set up, so its key is on screen; the account key. */
async function showKey(): Promise<string> {
  const accountKey = showRecovery(windowKind.Component);
  await screen.findByRole('button', { name: 'Set up recovery' });
  press('Set up recovery');
  await screen.findByText(RECOVERY_KEY);
  return accountKey;
}

describe('the recovery key in the window', () => {
  const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard');

  beforeEach(() => {
    vi.mocked(recoveryStatus).mockReset().mockResolvedValue({ kind: 'none' });
    vi.mocked(pendingRecoveryKey).mockReset().mockReturnValue(null);
    vi.mocked(acknowledgeRecovery).mockReset();
    vi.mocked(startRecovery).mockReset().mockResolvedValue(RECOVERY_KEY);
  });

  afterEach(() => {
    if (original === undefined) {
      Reflect.deleteProperty(navigator, 'clipboard');
    } else {
      Object.defineProperty(navigator, 'clipboard', original);
    }
  });

  it('sets recovery up for the account and shows the key it returns', async () => {
    const accountKey = await showKey();

    expect(startRecovery).toHaveBeenCalledExactlyOnceWith(
      accountKey,
      expect.objectContaining({ baseUrl: 'https://wired.example' }),
      '@lain:wired.example',
    );
    expect(screen.getByText(/it will not be shown again/u)).toBeVisible();
  });

  it('keeps Close off until "I have saved it" is ticked', async () => {
    await showKey();

    expect(screen.getByRole('button', { name: 'Close' })).toBeDisabled();

    fireEvent.click(screen.getByRole('checkbox', { name: 'I have saved it' }));

    expect(screen.getByRole('button', { name: 'Close' })).toBeEnabled();

    fireEvent.click(screen.getByRole('checkbox', { name: 'I have saved it' }));

    expect(screen.getByRole('button', { name: 'Close' })).toBeDisabled();
  });

  it('forgets the key and closes the window when Close is pressed', async () => {
    const accountKey = await showKey();
    fireEvent.click(screen.getByRole('checkbox', { name: 'I have saved it' }));

    press('Close');

    expect(acknowledgeRecovery).toHaveBeenCalledExactlyOnceWith(accountKey);
    expect(openKinds()).toBe('status');
  });

  it('does not forget the key while Close is off', async () => {
    await showKey();

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(acknowledgeRecovery).not.toHaveBeenCalled();
    expect(openKinds()).toBe('status recovery');
  });

  it('copies the key', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    await showKey();

    press('Copy');

    const note = await screen.findByText('Recovery key copied');

    expect(note).toBeVisible();
    expect(writeText).toHaveBeenCalledExactlyOnceWith(RECOVERY_KEY);
  });

  it('says so when the browser will not copy it', async () => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
    await showKey();

    press('Copy');

    const note = await screen.findByText(/would not copy it/u);

    expect(note).toBeVisible();
  });

  it('downloads the key as a text file made from a blob', async () => {
    const urls = stubObjectUrls();
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    await showKey();

    press('Download');

    await waitFor(() => {
      expect(click).toHaveBeenCalledExactlyOnceWith();
    });

    const blob = urls.create.mock.calls[0]?.[0];

    expect(blob?.type).toBe('text/plain');
    await expect(blob?.text()).resolves.toBe(`${RECOVERY_KEY}\n`);
    expect(urls.revoke).toHaveBeenCalledExactlyOnceWith('blob:media-1');
  });

  it('shows a key made before and not acknowledged, and keeps it when the status arrives', async () => {
    vi.mocked(pendingRecoveryKey).mockReturnValue(RECOVERY_KEY);

    showRecovery(windowKind.Component);
    await waitFor(() => {
      expect(recoveryStatus).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ baseUrl: 'https://wired.example' }),
        '@lain:wired.example',
      );
    });
    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByText(RECOVERY_KEY)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Close' })).toBeDisabled();
    expect(startRecovery).not.toHaveBeenCalled();
  });
});
