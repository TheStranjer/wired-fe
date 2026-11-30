/**
 * Tests for the actions of a session in the devices window (WFE-402): the
 * inline rename and its `PUT`, and Sign out with its `DELETE`: the list loaded
 * again on success, the account-page link when the homeserver wants the user
 * to approve it themselves, and the failure notice.
 */
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { runnerAnswering, showWindow, trusting } from './windowHarness';
import uia from '../../api/fixtures/matrix/uia_required.json';
import { DEVICES_WINDOW, type DeviceCall, devicesDesk, serveDevices } from '../../test/devicesDesk';

vi.mock(import('../../matrix/crypto/deviceTrust'), () => ({ deviceTrust: vi.fn() }));

const LIST = [
  { device_id: 'ABCDEFGHIJ', display_name: 'This browser', last_seen_ts: 2 },
  { device_id: 'PHONE', display_name: 'Old phone', last_seen_ts: 1 },
];
const OK = { status: 200, body: {} };

/** Shows the devices window of the signed-in desk. */
function show(): void {
  showWindow(devicesDesk(), DEVICES_WINDOW, runnerAnswering({ ok: true }));
}

/** How many times the homeserver was asked for the list. */
function lists(calls: readonly DeviceCall[]): number {
  return calls.filter((call) => call.method === 'GET').length;
}

describe('renaming a session', () => {
  beforeEach(() => {
    trusting({});
  });

  it('opens a field with the name, focused, and sends the new name with PUT', async () => {
    const calls = serveDevices(LIST, OK);

    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Rename Old phone' }));
    const field = screen.getByRole('textbox', { name: 'New name for Old phone' });

    expect(field).toHaveValue('Old phone');
    expect(field).toHaveFocus();

    fireEvent.change(field, { target: { value: '  Pocket  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => {
      expect(lists(calls)).toBe(2);
    });

    expect(calls).toContainEqual({
      method: 'PUT',
      path: '/v3/devices/PHONE',
      body: JSON.stringify({ display_name: 'Pocket' }),
    });
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('starts empty for a session with no name', async () => {
    serveDevices([...LIST, { device_id: 'BARE' }], OK);

    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Rename BARE' }));

    expect(screen.getByRole('textbox', { name: 'New name for BARE' })).toHaveValue('');
  });

  it('closes without sending anything on Cancel', async () => {
    const calls = serveDevices(LIST, OK);

    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Rename Old phone' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(calls.map((call) => call.method)).toStrictEqual(['GET']);
  });

  it('says why the homeserver refused and keeps the field open', async () => {
    serveDevices(LIST, { status: 403, body: { errcode: 'M_FORBIDDEN', error: 'No' } });

    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Rename Old phone' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    const found = await screen.findByText(/Could not rename Old phone/u);

    expect(found).toBeInTheDocument();
    expect(screen.getByRole('textbox')).toBeInTheDocument();
  });

  it('names a session with no name by its id when the homeserver refused', async () => {
    serveDevices([...LIST, { device_id: 'BARE' }], {
      status: 403,
      body: { errcode: 'M_FORBIDDEN', error: 'No' },
    });

    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Rename BARE' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    const found = await screen.findByText(/Could not rename BARE/u);

    expect(found).toBeInTheDocument();
  });
});

describe('signing a session out', () => {
  beforeEach(() => {
    trusting({});
  });

  it('deletes the device and loads the list again', async () => {
    const calls = serveDevices(LIST, OK);

    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Sign out Old phone' }));
    await waitFor(() => {
      expect(lists(calls)).toBe(2);
    });

    expect(calls).toContainEqual({ method: 'DELETE', path: '/v3/devices/PHONE', body: '' });
  });

  it('offers no sign-out for this session', async () => {
    serveDevices(LIST, OK);

    show();
    await screen.findByText('Old phone');

    expect(screen.queryByRole('button', { name: 'Sign out This browser' })).not.toBeInTheDocument();
  });

  it('points at the account page when the homeserver asks for user-interactive auth', async () => {
    serveDevices(LIST, { status: 401, body: uia });

    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Sign out Old phone' }));
    const link = await screen.findByRole('link', {
      name: 'Sign out this session from your account page',
    });

    expect(link).toHaveAttribute('href', 'https://wired.example/account');
    expect(link).toHaveAttribute('target', '_blank');
    expect(screen.getByText('Old phone')).toBeInTheDocument();
  });

  it('says why a sign-out failed', async () => {
    serveDevices(LIST, { status: 500, body: { errcode: 'M_UNKNOWN', error: 'Boom' } });

    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Sign out Old phone' }));

    const found = await screen.findByText(/Could not sign out Old phone/u);

    expect(found).toBeInTheDocument();
  });
});
