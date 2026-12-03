/**
 * Tests for accepting a direct invite (WFE-421): the room is added to
 * `m.direct` under the inviter beside what is already there, a normal invite
 * writes nothing, and a failed read or write prints a line after the join.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { JSX } from 'react';
import { describe, expect, it } from 'vitest';

import { windowKind } from './windowKind';
import { AppStateProvider, useAppState } from '../../state/StateContext';
import { INVITED_ROOM, serveDirectInvite } from '../../test/matrixDirectInvite';
import { DIRECT_PATH } from '../../test/matrixQuery';
import { type RoomsSync, roomsDesk } from '../../test/matrixRooms';

const EVE = '@eve:wired.example';
const BOB = '@bob:wired.example';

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

/** The methods of the calls in {@link sent}, in order. */
function methodsOf(sent: ReturnType<typeof serveDirectInvite>): readonly string[] {
  return sent.map((call) => call.method);
}

/** Renders the rooms window with {@link invite} pending. */
function renderInvites(invite: NonNullable<RoomsSync['invite']>): void {
  const desk = roomsDesk({ invite });
  const { Component } = windowKind;
  render(
    <AppStateProvider initial={desk.state}>
      <Component windowId={desk.windowId} />
      <Alerts />
    </AppStateProvider>,
  );
}

/** Accepts the invite named {@link name}. */
function click(name: string): void {
  fireEvent.click(screen.getByRole('button', { name: `Accept the invite to ${name}` }));
}

/** Renders one direct invite from eve and accepts it. */
function acceptDirect(): void {
  renderInvites({ [INVITED_ROOM]: { name: 'secret', inviter: EVE, isDirect: true } });
  click('secret');
}

describe('accepting a direct invite', () => {
  it('starts m.direct with the inviter and the room when there is none', async () => {
    const sent = serveDirectInvite();

    acceptDirect();

    await waitFor(() => {
      expect(sent).toHaveLength(3);
    });

    expect(methodsOf(sent)).toStrictEqual(['POST', 'GET', 'PUT']);
    expect(sent[2]).toStrictEqual({
      method: 'PUT',
      path: DIRECT_PATH,
      body: { [EVE]: [INVITED_ROOM] },
    });
  });

  it('keeps the entries already there', async () => {
    const sent = serveDirectInvite({
      read: { status: 200, body: { [BOB]: ['!b:x'], [EVE]: ['!old:x'] } },
    });

    acceptDirect();

    await waitFor(() => {
      expect(sent).toHaveLength(3);
    });

    expect(sent[2]?.body).toStrictEqual({ [BOB]: ['!b:x'], [EVE]: ['!old:x', INVITED_ROOM] });
  });

  it.each(['read', 'save'] as const)(
    'prints a line after the join when the %s of m.direct fails',
    async (failing) => {
      const sent = serveDirectInvite({
        [failing]: { status: 500, body: { errcode: 'M_UNKNOWN', error: 'Boom' } },
      });

      acceptDirect();

      const line = await screen.findByText(
        'Joined secret, but could not record it as a direct chat: Matrix error M_UNKNOWN: Boom',
      );

      expect(line).toBeVisible();
      expect(sent[0]?.path).toBe('/v3/join/!i%3Awired.example');
      expect(sent.filter((call) => call.method === 'PUT')).toHaveLength(failing === 'read' ? 0 : 1);
    },
  );

  it('leaves m.direct alone for an invite that is not direct', async () => {
    const sent = serveDirectInvite();
    renderInvites({
      '!plain:wired.example': { name: 'plain', inviter: BOB },
      [INVITED_ROOM]: { name: 'secret', inviter: EVE, isDirect: true },
    });

    click('plain');
    click('secret');

    await waitFor(() => {
      expect(methodsOf(sent)).toStrictEqual(['POST', 'POST', 'GET', 'PUT']);
    });

    expect(sent[3]?.body).toStrictEqual({ [EVE]: [INVITED_ROOM] });
  });
});
