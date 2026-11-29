/**
 * Tests for the whois window of a Matrix user (WFE-379): the profile the
 * homeserver has (display name, avatar), the user id, presence, the rooms
 * shared with the user from local state, and a refused or unreachable
 * profile. The actions are ./MatrixWhois.actions.test's.
 */
import { screen, within } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { showWhois } from './whoisHarness';
import { appReducer } from '../../state/reducer';
import { stubObjectUrls } from '../../test/matrixMedia';
import { MATRIX_PROFILE } from '../../test/matrixSession';
import { presenceAction } from '../../test/roomMembersDesk';
import { ACCOUNT } from '../../test/roomWindow';
import { server } from '../../test/server';
import { BOB, bobInRoom, serveProfile, whoisDesk } from '../../test/whoisDesk';

describe('the profile of a Matrix user', () => {
  it('shows the display name and the user id once the profile arrives', async () => {
    serveProfile({ displayname: 'Bob Ross' });

    showWhois(whoisDesk(0), bobInRoom());

    expect(screen.getByText('Loading profile…')).toBeInTheDocument();

    await screen.findByText('Bob Ross');

    expect(screen.getByText(BOB)).toBeInTheDocument();
    expect(screen.queryByText('Loading profile…')).toBeNull();
  });

  it('shows the presence and the rooms in common', async () => {
    serveProfile({ displayname: 'Bob Ross' });

    showWhois(appReducer(whoisDesk(0), presenceAction(BOB, 'online')), bobInRoom());
    await screen.findByText('Bob Ross');

    const rooms = within(screen.getByRole('list', { name: 'Rooms you share' }));

    expect(screen.getByText('Presence: online')).toBeInTheDocument();
    expect(rooms.getByText('the wired')).toBeInTheDocument();
  });

  it('says presence is unknown and that there are no rooms in common', async () => {
    serveProfile({});

    showWhois(whoisDesk(0, 'leave'), bobInRoom());

    await screen.findByText('Presence: unknown');

    expect(screen.getByText('No rooms in common')).toBeInTheDocument();
  });

  it('shows the avatar as an authenticated media request', async () => {
    stubObjectUrls();
    const seen: (string | null)[] = [];
    server.use(
      http.get(`${ACCOUNT.origin}/_matrix/client/v1/media/thumbnail/:server/:id`, ({ request }) => {
        seen.push(request.headers.get('Authorization'));
        return HttpResponse.arrayBuffer(new Uint8Array([1]).buffer, {
          headers: { 'Content-Type': 'image/png' },
        });
      }),
    );
    serveProfile({ displayname: 'Bob Ross', avatar_url: 'mxc://wired.example/bob' });

    showWhois(whoisDesk(0), bobInRoom());

    await screen.findByRole('img', { name: 'Avatar of Bob Ross' });

    expect(seen).toStrictEqual([`Bearer ${ACCOUNT.token}`]);
  });

  it('says why the profile did not arrive and keeps what the client knows', async () => {
    server.use(
      http.get(`${ACCOUNT.origin}/_matrix/client/v3/profile/:userId`, () =>
        HttpResponse.json({ errcode: 'M_NOT_FOUND', error: 'Profile not found' }, { status: 404 }),
      ),
    );

    showWhois(whoisDesk(0), bobInRoom());

    await screen.findByText('Matrix error M_NOT_FOUND: Profile not found');

    expect(screen.getByText('the wired')).toBeInTheDocument();
  });

  it('does not ask a homeserver when the account has none', () => {
    const without = appReducer(whoisDesk(0), {
      type: 'profile',
      profile: {
        ...MATRIX_PROFILE,
        capabilities: { ...MATRIX_PROFILE.capabilities, matrix: null },
      },
    });

    showWhois(without, bobInRoom());

    expect(screen.getByText("Not connected to this account's Matrix server")).toBeInTheDocument();
  });
});
