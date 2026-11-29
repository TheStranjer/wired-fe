/**
 * Tests for the Matrix hash routes in the router (decision 4, WFE-375): a
 * route opens for the active account when it has a Matrix session, else for
 * the first signed-in account that has one, and takes the hash away; with no
 * such account one info line is printed and the hash is kept; a Matrix user
 * prints one line. The homeserver is served by MSW.
 */
import { waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';

import { useHashRoute } from './useHashRoute';
import { type StoredAccount, accountKey } from '../accounts/accountStore';
import type { AppAction } from '../state/reducer';
import { LAIN, mountRouter, statusLines, visit } from '../test/hashRoute';
import { MATRIX_PROFILE } from '../test/matrixSession';
import { ACCOUNT, ROOM_ID, ROOM_WINDOW } from '../test/roomWindow';
import { server } from '../test/server';

/** An account on `https://b.example`, which has no Matrix identity. */
const BOB: StoredAccount = {
  ...LAIN,
  key: accountKey('https://b.example', '9'),
  origin: 'https://b.example',
  accountId: '9',
  handle: 'bob@b.example',
};

/** Lain's instance, detected as serving Matrix. */
const DETECTED: AppAction = { type: 'profile', profile: MATRIX_PROFILE };

/** Serve the joined rooms of lain's homeserver: just {@link ROOM_ID}. */
function serveJoined(): void {
  server.use(
    http.get(`${MATRIX_PROFILE.origin}/_matrix/client/v3/joined_rooms`, () =>
      HttpResponse.json({ joined_rooms: [ROOM_ID] }),
    ),
  );
}

describe('useHashRoute with a Matrix route', () => {
  afterEach(() => {
    visit('/');
  });

  it('opens the room for the active account when it has Matrix, and takes the hash away', async () => {
    serveJoined();
    visit(`/#/${ROOM_ID}`);

    const { result } = mountRouter(useHashRoute, true, [
      { type: 'accounts', accounts: [BOB, ACCOUNT], activeKey: ACCOUNT.key },
      DETECTED,
    ]);

    await waitFor(() => {
      expect(result.current.state.windows.activeId).toBe(ROOM_WINDOW);
    });

    expect(window.location.hash).toBe('');
  });

  it('opens it for the first account with Matrix when the active one has none', async () => {
    serveJoined();
    visit(`/#/${ROOM_ID}`);

    const { result } = mountRouter(useHashRoute, true, [
      { type: 'accounts', accounts: [BOB, ACCOUNT], activeKey: BOB.key },
      DETECTED,
    ]);

    await waitFor(() => {
      expect(result.current.state.windows.activeId).toBe(ROOM_WINDOW);
    });
  });

  it('prints one line and keeps the hash when no account has Matrix', () => {
    visit(`/#/${ROOM_ID}`);

    const { result } = mountRouter(useHashRoute, true, [
      { type: 'accounts', accounts: [BOB], activeKey: BOB.key },
    ]);

    expect(statusLines(result.current.state)).toStrictEqual([
      'No signed-in account has Matrix, so the link cannot be opened. Type /connect to log in with one.',
    ]);
    expect(window.location.hash).toBe(`#/${ROOM_ID}`);
    expect(result.current.state.windows.activeId).toBe('status');
  });

  it('prints one line for a Matrix user', async () => {
    visit('/#/@ally:x.example');

    const { result } = mountRouter(useHashRoute, true, [
      { type: 'accounts', accounts: [ACCOUNT], activeKey: ACCOUNT.key },
      DETECTED,
    ]);

    await waitFor(() => {
      expect(statusLines(result.current.state)).toStrictEqual([
        'Matrix user @ally:x.example. Direct messages to Matrix users are not available yet.',
      ]);
    });

    expect(window.location.hash).toBe('');
  });
});
