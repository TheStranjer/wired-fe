/**
 * Tests for the room window of a room the account has left (WFE-382): once
 * `/sync` has answered without the room it says "You are no longer in this
 * room" with a Join button instead of the loading line; Join joins the room
 * by its id as the account, and a refusal or an account with no session prints
 * an error line instead; a room that is still joined shows no such line.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { HttpResponse } from 'msw';
import type { JSX } from 'react';
import { describe, expect, it } from 'vitest';

import { RoomWindow } from './RoomWindow';
import { appReducer } from '../../state/reducer';
import { openRoom } from '../../state/roomWindow';
import { AppStateProvider, useAppState } from '../../state/StateContext';
import { recordCalls } from '../../test/matrixCalls';
import { type RoomsSync, syncedRooms } from '../../test/matrixRooms';
import { matrixSetup } from '../../test/matrixSession';
import { ORIGIN } from '../../test/refreshHarness';
import { windowId } from '../../windows/model';

const ROOM = '!gone:wired.example';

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

/** Renders the window of {@link ROOM} on a desk where `/sync` answered with {@link joined}, the account having Matrix unless {@link detected} says not. */
function show(joined: NonNullable<RoomsSync['join']>, detected = true): void {
  const { deps, key } = matrixSetup(detected);
  const opened = appReducer(deps.getState(), openRoom(key, ROOM, 'here'));
  const state = appReducer(opened, syncedRooms(key, { join: joined }));
  render(
    <AppStateProvider initial={state}>
      <RoomWindow windowId={windowId({ kind: 'room', accountKey: key, target: ROOM })} />
      <Alerts />
    </AppStateProvider>,
  );
}

describe('a room window of a room the account has left', () => {
  it('says so, with a Join button, instead of loading', () => {
    show({ '!other:wired.example': {} });

    expect(screen.getByText('You are no longer in this room')).toBeVisible();
    expect(screen.getByRole('button', { name: `Join ${ROOM}` })).toBeVisible();
    expect(screen.queryByText('Loading room…')).toBeNull();
  });

  it('says so when /sync answered with no rooms at all', () => {
    show({});

    expect(screen.getByText('You are no longer in this room')).toBeVisible();
  });

  it('shows no such line while the room is still joined', () => {
    show({ [ROOM]: {} });

    expect(screen.queryByText('You are no longer in this room')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Join/ })).toBeNull();
  });

  it('joins the room by its id as the account', async () => {
    const calls = recordCalls(ORIGIN, () => HttpResponse.json({ room_id: ROOM }));
    show({});

    fireEvent.click(screen.getByRole('button', { name: `Join ${ROOM}` }));

    await waitFor(() => {
      expect(calls).toHaveLength(1);
    });

    expect(calls[0]).toMatchObject({
      method: 'POST',
      path: '/_matrix/client/v3/join/!gone%3Awired.example',
      authorization: 'Bearer token-1',
    });
  });

  it('prints the refusal when the homeserver says no', async () => {
    recordCalls(ORIGIN, () =>
      HttpResponse.json({ errcode: 'M_FORBIDDEN', error: 'Not invited' }, { status: 403 }),
    );
    show({});

    fireEvent.click(screen.getByRole('button', { name: `Join ${ROOM}` }));

    const line = await screen.findByText(
      `Could not join ${ROOM}: Matrix error M_FORBIDDEN: Not invited`,
    );

    expect(line).toBeVisible();
  });

  it('says so when the account has no Matrix session', () => {
    show({}, false);

    fireEvent.click(screen.getByRole('button', { name: `Join ${ROOM}` }));

    expect(
      screen.getByText(`Could not join ${ROOM}: No Matrix session for this account.`),
    ).toBeVisible();
  });
});
