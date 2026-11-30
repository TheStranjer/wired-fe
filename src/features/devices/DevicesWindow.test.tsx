/**
 * Tests for the devices window (WFE-402): the sessions listed this one first
 * then by last seen, each with its id, relative last seen and verified mark;
 * the Verify action running `/verify <id>`; the banner of an unverified session;
 * the loading, failure and unavailable notices.
 */
import { act, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { rows, runnerAnswering, showWindow, trusting } from './windowHarness';
import { setCrossSigningState } from '../../matrix/crypto/crossSigningStore';
import { initialAppState } from '../../state/appState';
import {
  DEVICES_WINDOW,
  bareDevicesDesk,
  devicesDesk,
  refuseDevices,
  serveDevices,
} from '../../test/devicesDesk';
import { ACCOUNT } from '../../test/roomWindow';
import type { LineRunner } from '../../views/LineRunnerContext';

vi.mock(import('../../matrix/crypto/deviceTrust'), () => ({ deviceTrust: vi.fn() }));

const NOW = Date.UTC(2026, 10, 30, 12, 0, 0);
const HOUR = 3_600_000;
const OK = { status: 200, body: {} };
const OWN = 'ABCDEFGHIJ';
const UNAVAILABLE = 'Sessions are not available for this account';

/** The sessions the homeserver lists: this one, an old phone, a recent laptop and one never seen. */
const LIST = [
  { device_id: 'PHONE', display_name: 'Old phone', last_seen_ts: NOW - 72 * HOUR },
  { device_id: 'NEVER', display_name: null, last_seen_ts: null },
  { device_id: OWN, display_name: 'This browser', last_seen_ts: NOW },
  { device_id: 'LAPTOP', display_name: 'Laptop', last_seen_ts: NOW - 2 * HOUR },
];

/** What each row says, in the order the rows come. */
const FACTS = [
  ['This browser', 'this session', OWN, 'last seen now', 'verified'],
  ['Laptop', 'LAPTOP', 'last seen 2 hours ago', 'verified'],
  ['Old phone', 'PHONE', 'last seen 3 days ago', 'unverified'],
  ['unnamed session', 'NEVER', 'never seen', 'unverified'],
];

/** Shows the devices window of {@link state}, with {@link run} as the line runner. */
function show(run: LineRunner = runnerAnswering({ ok: true }), state = devicesDesk()): void {
  showWindow(state, DEVICES_WINDOW, run);
}

describe('the devices window', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: NOW });
    trusting({ [OWN]: true, LAPTOP: true });
    setCrossSigningState(ACCOUNT.key, 'unknown');
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('says it is loading until the homeserver answers', async () => {
    serveDevices(LIST, OK);

    show();

    expect(screen.getByText('Loading sessions…')).toBeInTheDocument();

    await screen.findByText('Laptop');

    expect(screen.queryByText('Loading sessions…')).not.toBeInTheDocument();
  });

  it('lists this session first, marked, then the others by last seen', async () => {
    const calls = serveDevices(LIST, OK);

    show();
    await screen.findByText('Laptop');
    await screen.findAllByText('verified');

    expect(rows()).toHaveLength(FACTS.length);

    for (const [index, row] of rows().entries()) {
      for (const text of FACTS[index] ?? []) {
        expect(within(row).getByText(text)).toBeInTheDocument();
      }
    }

    expect(screen.getAllByText('this session')).toHaveLength(1);
    expect(calls).toMatchObject([{ method: 'GET', path: '/v3/devices' }]);
  });

  it('shows no mark while the machine cannot say', async () => {
    trusting(null);
    serveDevices(LIST, OK);

    show();
    await screen.findByText('Laptop');

    expect(screen.queryByText('verified')).not.toBeInTheDocument();
    expect(screen.queryByText('unverified')).not.toBeInTheDocument();
  });

  it('offers Verify on the sessions that are not verified, and not on this one', async () => {
    serveDevices(LIST, OK);

    show();
    await screen.findByText('Laptop');
    await screen.findAllByText('verified');

    expect(screen.getByRole('button', { name: 'Verify Old phone' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Verify NEVER' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Verify Laptop' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Verify This browser' })).not.toBeInTheDocument();
  });

  it('runs /verify with the device id when Verify is pressed', async () => {
    serveDevices(LIST, OK);
    const run = runnerAnswering({ ok: true });

    show(run);
    fireEvent.click(await screen.findByRole('button', { name: 'Verify Old phone' }));

    expect(run).toHaveBeenCalledExactlyOnceWith(['/verify PHONE']);
  });

  it('says what the command refused', async () => {
    serveDevices(LIST, OK);

    show(runnerAnswering({ ok: false, message: 'Encryption is not ready' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Verify Old phone' }));

    const found = await screen.findByText('Encryption is not ready');

    expect(found).toBeInTheDocument();
  });

  it('shows no banner while the account is ready', async () => {
    setCrossSigningState(ACCOUNT.key, 'ready');
    serveDevices(LIST, OK);

    show();
    await screen.findByText('Laptop');

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('shows the banner of an unverified session, and Verify this session runs /recovery', async () => {
    setCrossSigningState(ACCOUNT.key, 'needsVerification');
    serveDevices(LIST, OK);
    const run = runnerAnswering({ ok: true });

    show(run);
    await screen.findByText('Laptop');

    expect(screen.getByRole('status')).toHaveTextContent('This session is not verified');

    fireEvent.click(screen.getByRole('button', { name: 'Verify this session' }));

    expect(run).toHaveBeenCalledExactlyOnceWith(['/recovery']);
  });

  it('shows the banner when the account starts needing verification while open', async () => {
    serveDevices(LIST, OK);

    show();
    await screen.findByText('Laptop');

    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    act(() => {
      setCrossSigningState(ACCOUNT.key, 'needsVerification');
    });

    const found = await screen.findByRole('status');

    expect(found).toBeInTheDocument();
  });

  it('says why the list could not be loaded', async () => {
    refuseDevices();

    show();

    const found = await screen.findByText(/Could not load the sessions/u);

    expect(found).toBeInTheDocument();
  });

  it('says sessions are unavailable for a window with no account', () => {
    show(runnerAnswering({ ok: true }), initialAppState());

    expect(screen.getByText(UNAVAILABLE)).toBeInTheDocument();
  });

  it('says sessions are unavailable for an account with no Matrix identity', () => {
    show(runnerAnswering({ ok: true }), bareDevicesDesk({ ...ACCOUNT, matrix: null }, true));

    expect(screen.getByText(UNAVAILABLE)).toBeInTheDocument();
  });

  it('says sessions are unavailable for an instance with no Matrix homeserver', () => {
    show(runnerAnswering({ ok: true }), bareDevicesDesk(ACCOUNT, false));

    expect(screen.getByText(UNAVAILABLE)).toBeInTheDocument();
  });
});
