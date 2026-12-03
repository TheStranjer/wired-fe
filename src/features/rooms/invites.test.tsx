/**
 * Tests for answering an invite in the rooms window (WFE-368): Accept joins
 * the room and Decline leaves it, each through the account's Matrix session;
 * a refusal, or an account with no session, prints an error line (which
 * queues an alert) instead.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { HttpResponse } from 'msw';
import type { JSX } from 'react';
import { describe, expect, it } from 'vitest';

import { windowKind } from './windowKind';
import { AppStateProvider, useAppState } from '../../state/StateContext';
import { recordCalls } from '../../test/matrixCalls';
import { type RoomsDesk, roomsDesk } from '../../test/matrixRooms';
import { ORIGIN } from '../../test/refreshHarness';

const INVITE = {
  invite: { '!i:wired.example': { name: 'secret', inviter: '@eve:wired.example' } },
};

/** The texts of the alerts the app has queued. */
function Alerts(): JSX.Element {
  const { alerts } = useAppState();
  return (
    <ul aria-label="alerts">
      {alerts.map((alert) => (
        <li key={alert.id}>{alert.text}</li>
      ))}
    </ul>
  );
}

/** The ids of the rooms the account of {@link accountKey} awaits. */
function Awaited({ accountKey }: { readonly accountKey: string }): JSX.Element {
  const pending = useAppState().matrix.get(accountKey)?.pending ?? [];
  return (
    <ul aria-label="awaited">
      {[...pending].map((roomId) => (
        <li key={roomId}>{roomId}</li>
      ))}
    </ul>
  );
}

/** Renders the rooms window of {@link desk} with the alerts and awaited rooms beside it. */
function renderDesk(desk: RoomsDesk): void {
  const { Component } = windowKind;
  render(
    <AppStateProvider initial={desk.state}>
      <Component windowId={desk.windowId} />
      <Alerts />
      <Awaited accountKey={desk.accountKey} />
    </AppStateProvider>,
  );
}

describe('accepting an invite', () => {
  it('joins the room by its id as the account', async () => {
    const calls = recordCalls(ORIGIN, () => HttpResponse.json({ room_id: '!i:wired.example' }));
    renderDesk(roomsDesk(INVITE));

    fireEvent.click(screen.getByRole('button', { name: 'Accept the invite to secret' }));

    await waitFor(() => {
      expect(calls).toHaveLength(1);
    });

    expect(calls[0]).toMatchObject({
      method: 'POST',
      path: '/_matrix/client/v3/join/!i%3Awired.example',
      authorization: 'Bearer token-1',
    });
  });

  it('awaits the room until /sync brings it', async () => {
    recordCalls(ORIGIN, () => HttpResponse.json({ room_id: '!i:wired.example' }));
    renderDesk(roomsDesk(INVITE));

    fireEvent.click(screen.getByRole('button', { name: 'Accept the invite to secret' }));

    const awaited = await screen.findByText('!i:wired.example');

    expect(awaited).toBeVisible();
  });

  it('prints the refusal when the homeserver says no', async () => {
    recordCalls(ORIGIN, () =>
      HttpResponse.json({ errcode: 'M_FORBIDDEN', error: 'Not invited' }, { status: 403 }),
    );
    renderDesk(roomsDesk(INVITE));

    fireEvent.click(screen.getByRole('button', { name: 'Accept the invite to secret' }));

    const line = await screen.findByText(
      'Could not join secret: Matrix error M_FORBIDDEN: Not invited',
    );

    expect(line).toBeVisible();
  });

  it('says so when the account has no Matrix session', () => {
    renderDesk(roomsDesk(INVITE, false));

    fireEvent.click(screen.getByRole('button', { name: 'Accept the invite to secret' }));

    expect(
      screen.getByText('Could not join secret: No Matrix session for this account.'),
    ).toBeVisible();
  });

  it('names an unnamed invite after its inviter in the failure line', () => {
    const unnamed = {
      invite: { '!i:wired.example': { inviter: '@eve:wired.example', inviterName: 'Eve' } },
    };
    renderDesk(roomsDesk(unnamed, false));

    fireEvent.click(screen.getByRole('button', { name: 'Accept the invite to Eve' }));

    expect(
      screen.getByText('Could not join Eve: No Matrix session for this account.'),
    ).toBeVisible();
  });
});

describe('declining an invite', () => {
  it('leaves the room as the account', async () => {
    const calls = recordCalls(ORIGIN, () => HttpResponse.json({}));
    renderDesk(roomsDesk(INVITE));

    fireEvent.click(screen.getByRole('button', { name: 'Decline the invite to secret' }));

    await waitFor(() => {
      expect(calls).toHaveLength(1);
    });

    expect(calls[0]).toMatchObject({
      method: 'POST',
      path: '/_matrix/client/v3/rooms/!i%3Awired.example/leave',
      authorization: 'Bearer token-1',
    });
  });

  it('prints the refusal when the homeserver says no', async () => {
    recordCalls(ORIGIN, () =>
      HttpResponse.json({ errcode: 'M_UNKNOWN', error: 'Boom' }, { status: 500 }),
    );
    renderDesk(roomsDesk(INVITE));

    fireEvent.click(screen.getByRole('button', { name: 'Decline the invite to secret' }));

    const line = await screen.findByText('Could not decline secret: Matrix error M_UNKNOWN: Boom');

    expect(line).toBeVisible();
  });

  it('says so when the account has no Matrix session', () => {
    renderDesk(roomsDesk(INVITE, false));

    fireEvent.click(screen.getByRole('button', { name: 'Decline the invite to secret' }));

    expect(
      screen.getByText('Could not decline secret: No Matrix session for this account.'),
    ).toBeVisible();
  });
});
