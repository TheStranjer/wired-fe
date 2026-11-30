/**
 * Tests for the device screens of the Matrix account window (WFE-356): one
 * device to view, and to sign out (`org.matrix.session_view`,
 * `org.matrix.session_end`). The homeserver is answered over MSW.
 */
import { fireEvent, screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { windowKind } from './windowKind';
import { HOMESERVER, showAccount } from '../../test/matrixAccountWindow';
import { server } from '../../test/server';

const { Component } = windowKind;

const DEVICES = `${HOMESERVER}/_matrix/client/v3/devices`;

const PHONE = {
  device_id: 'PHONE1',
  display_name: 'Lain’s phone',
  last_seen_ip: '10.0.0.7',
  last_seen_ts: Date.UTC(2026, 10, 24, 12),
};

describe('the device screens', () => {
  it('shows one device (org.matrix.session_view)', async () => {
    server.use(http.get(`${DEVICES}/PHONE1`, () => HttpResponse.json(PHONE)));
    showAccount(Component, { action: 'org.matrix.session_view', deviceId: 'PHONE1' });

    const found = await screen.findByText('Lain’s phone (PHONE1)');

    expect(found).toBeInTheDocument();
    expect(screen.queryByText(/Sign this device out\?/u)).not.toBeInTheDocument();
  });

  it('shows a device’s name as text, never as markup', async () => {
    const hostile = '<img src=x onerror=alert(1)>';
    server.use(
      http.get(`${DEVICES}/EVIL`, () =>
        HttpResponse.json({ device_id: 'EVIL', display_name: hostile }),
      ),
    );
    showAccount(Component, { action: 'org.matrix.session_view', deviceId: 'EVIL' });

    const found = await screen.findByText(`${hostile} (EVIL)`);

    expect(found).toBeInTheDocument();
    expect(document.querySelector('img')).toBeNull();
  });

  it('says why a device could not be loaded', async () => {
    server.use(
      http.get(`${DEVICES}/GONE`, () =>
        HttpResponse.json({ errcode: 'M_NOT_FOUND', error: 'Unknown device' }, { status: 404 }),
      ),
    );
    showAccount(Component, { action: 'org.matrix.session_view', deviceId: 'GONE' });

    const found = await screen.findByText(/M_NOT_FOUND/u);

    expect(found).toBeInTheDocument();
  });

  it('asks, then signs the device out (org.matrix.session_end)', async () => {
    let deleted = false;
    server.use(
      http.get(`${DEVICES}/PHONE1`, () => HttpResponse.json(PHONE)),
      http.delete(`${DEVICES}/PHONE1`, () => {
        deleted = true;
        return HttpResponse.json({});
      }),
    );
    showAccount(Component, { action: 'org.matrix.session_end', deviceId: 'PHONE1' });

    await screen.findByText(/Sign this device out\? It stops working/u);

    expect(deleted).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Sign this device out' }));

    const done = await screen.findByRole('status');

    expect(done).toHaveTextContent('Device PHONE1 is signed out.');
    expect(deleted).toBe(true);
    expect(screen.queryByRole('button', { name: 'Sign this device out' })).not.toBeInTheDocument();
  });

  it('keeps the button and says why when the device cannot be signed out', async () => {
    server.use(
      http.get(`${DEVICES}/PHONE1`, () => HttpResponse.json(PHONE)),
      http.delete(`${DEVICES}/PHONE1`, () =>
        HttpResponse.json({ errcode: 'M_FORBIDDEN', error: 'No' }, { status: 403 }),
      ),
    );
    showAccount(Component, { action: 'org.matrix.session_end', deviceId: 'PHONE1' });

    fireEvent.click(await screen.findByRole('button', { name: 'Sign this device out' }));

    const found = await screen.findByRole('alert');

    expect(found).toHaveTextContent('M_FORBIDDEN');
    expect(screen.getByRole('button', { name: 'Sign this device out' })).toBeInTheDocument();
  });

  it.each(['org.matrix.session_view', 'org.matrix.session_end'])(
    'says the link names no device for %s without a device id',
    (action) => {
      showAccount(Component, { action, deviceId: null });

      expect(screen.getByText('This link names no device.')).toBeInTheDocument();
    },
  );
});
