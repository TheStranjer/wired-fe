/**
 * The admin window when the server says no: a refused change, a key outside
 * its whitelist, a token without admin access, a server before Connected, and
 * a setting the server did not send.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { AdminWindow } from './AdminWindow';
import wiredPreB1 from '../../api/fixtures/adminConfig/wired-pre-b1.json';
import { WIRED_CAPABILITIES } from '../../capabilities/testCapabilities';
import { AppStateProvider } from '../../state/StateContext';
import { adminState, adminWindowId, serveAdmin, withoutSetting } from '../../test/adminDesk';

/** Draw the admin window of lain; {@link signedOut} names no account in the window instead. */
function showAdmin(signedOut = false): void {
  const key = signedOut ? null : undefined;
  render(
    <AppStateProvider initial={adminState(WIRED_CAPABILITIES, key)}>
      <AdminWindow windowId={adminWindowId(key)} />
    </AppStateProvider>,
  );
}

describe(AdminWindow, () => {
  it('shows the refusal and keeps the old choice', async () => {
    serveAdmin({ refusal: { error: 'mode must be one of off, passive, crawl' } });
    showAdmin();

    fireEvent.click(await screen.findByRole('radio', { name: /^Passive/u }));

    await expect(screen.findByRole('alert')).resolves.toHaveTextContent(
      'The server refused that: mode must be one of off, passive, crawl',
    );
    expect(screen.getByRole('radio', { name: /^Crawl/u })).toBeChecked();
  });

  it('says when the server does not allow the setting', async () => {
    serveAdmin({ refusal: { error: 'Config not allowed: :wired/:connected' }, status: 400 });
    showAdmin();

    fireEvent.click(await screen.findByRole('checkbox', { name: 'Learned ranking' }));

    await expect(screen.findByRole('alert')).resolves.toHaveTextContent(
      "This server doesn't allow changing that setting.",
    );
    expect(screen.getByRole('checkbox', { name: 'Learned ranking' })).not.toBeChecked();
  });

  it('shows the note that this server has no Connected settings', async () => {
    serveAdmin({ before: wiredPreB1 });
    showAdmin();

    await expect(
      screen.findByText("This server doesn't have Connected settings yet."),
    ).resolves.toBeInTheDocument();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  });

  it('says the sign-in has no admin access when the read is refused', async () => {
    serveAdmin({ readStatus: 403, before: { error: 'forbidden' } });
    showAdmin();

    await expect(screen.findByRole('alert')).resolves.toHaveTextContent(
      "This account's sign-in has no admin access any more; run /admin to sign in again.",
    );
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  });

  it('says what went wrong when the read fails otherwise', async () => {
    serveAdmin({ readStatus: 500, before: { error: 'boom' } });
    showAdmin();

    await expect(screen.findByRole('alert')).resolves.toHaveTextContent('HTTP 500: boom');
  });

  it('leaves out a switch the server did not send', async () => {
    serveAdmin({ before: withoutSetting('learned_ranking') });
    showAdmin();

    await expect(
      screen.findByRole('checkbox', { name: 'Text embeddings' }),
    ).resolves.toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'Learned ranking' })).not.toBeInTheDocument();
  });

  it('leaves out the mode when the server did not send it', async () => {
    serveAdmin({ before: withoutSetting('mode') });
    showAdmin();

    await expect(
      screen.findByRole('checkbox', { name: 'Text embeddings' }),
    ).resolves.toBeInTheDocument();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  });

  it('asks to sign in when the window names no account', () => {
    serveAdmin();
    showAdmin(true);

    expect(screen.getByText('Sign in to administer a server.')).toBeInTheDocument();
  });
});
