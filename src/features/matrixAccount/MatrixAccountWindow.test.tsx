/**
 * Tests for the Matrix account window (WFE-356): one screen per action, an
 * action it does not know, and an account with no Matrix identity. The
 * homeserver and the instance are answered over MSW.
 */
import { fireEvent, screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { windowKind } from './windowKind';
import { initialAppState } from '../../state/appState';
import {
  ACTIVE_PROBE,
  HOMESERVER,
  showAccount,
  showMissingWindow,
} from '../../test/matrixAccountWindow';
import { server } from '../../test/server';
import type { WindowState } from '../../windows/model';

const { Component } = windowKind;

const DEVICES = `${HOMESERVER}/_matrix/client/v3/devices`;

const PHONE = {
  device_id: 'PHONE1',
  display_name: 'Lain’s phone',
  last_seen_ip: '10.0.0.7',
  last_seen_ts: Date.UTC(2026, 10, 24, 12),
};

/** Answers the device list with {@link devices}. */
function serveDevices(devices: readonly Record<string, unknown>[]): void {
  server.use(http.get(DEVICES, () => HttpResponse.json({ devices })));
}

describe('the Matrix account window', () => {
  it('is the matrixAccount kind and its topic is the window title', () => {
    expect(windowKind.kind).toBe('matrixAccount');

    const win: WindowState = {
      id: 'x',
      ref: { kind: 'matrixAccount', accountKey: null, target: null },
      title: 'matrix account',
      unread: 0,
      highlight: false,
      display: {},
    };

    expect(windowKind.topic(win, initialAppState())).toBe('matrix account');
  });

  it('opens the profile of the account’s own Matrix user (org.matrix.profile)', () => {
    showAccount(Component, { action: 'org.matrix.profile', deviceId: null });

    expect(screen.getByText('Your Matrix profile is @lain:wired.example.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Open profile' }));

    expect(screen.getByRole('region', { name: ACTIVE_PROBE })).toHaveTextContent(
      '@lain:wired.example',
    );
  });

  it('lists the devices with their last-seen lines (org.matrix.sessions_list)', async () => {
    serveDevices([PHONE, { device_id: 'BARE' }, { device_id: 'NOIP', last_seen_ts: 0 }]);
    showAccount(Component, { action: 'org.matrix.sessions_list', deviceId: null });

    const items = await screen.findAllByRole('listitem');

    expect(items.map((item) => item.textContent)).toStrictEqual([
      'Lain’s phone (PHONE1)Last seen 2026-11-24 from 10.0.0.7',
      'unnamed device (BARE)Never seen',
      'unnamed device (NOIP)Last seen 1970-01-01',
    ]);
  });

  it('says so when the account has no devices', async () => {
    serveDevices([]);
    showAccount(Component, { action: 'org.matrix.sessions_list', deviceId: null });

    const found = await screen.findByText('This account has no devices.');

    expect(found).toBeInTheDocument();
  });

  it('says why the list could not be loaded', async () => {
    server.use(
      http.get(DEVICES, () =>
        HttpResponse.json({ errcode: 'M_FORBIDDEN', error: 'No' }, { status: 403 }),
      ),
    );
    showAccount(Component, { action: 'org.matrix.sessions_list', deviceId: null });

    const found = await screen.findByText(/M_FORBIDDEN/u);

    expect(found).toBeInTheDocument();
  });

  it('says in one line that it cannot do an unknown action, as text', () => {
    showAccount(Component, { action: '<b>wipe</b>', deviceId: null });

    expect(screen.getByText('This page cannot do “<b>wipe</b>”.')).toBeInTheDocument();
    expect(document.querySelector('b')).toBeNull();
  });

  it('says the account has no Matrix identity when it has none', () => {
    showAccount(Component, { action: 'org.matrix.sessions_list', deviceId: null }, false);

    expect(screen.getByText('This account has no Matrix identity here.')).toBeInTheDocument();
  });

  it('says the account has no Matrix identity for a window that is not open', () => {
    showMissingWindow(Component);

    expect(screen.getByText('This account has no Matrix identity here.')).toBeInTheDocument();
  });
});
