/**
 * Tests for the actions of a Matrix whois (WFE-379): which of Message, Invite,
 * Kick and Ban are offered depends on the focused room's permissions and on
 * the user's membership there, and each runs `/query`, `/invite`, `/kick` or
 * `/ban` through the line runner (the room commands after a `/win` that
 * focuses the room), with the refusal shown when there is one.
 */
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { actionNames, runnerAnswering, showWhois } from './whoisHarness';
import { appReducer } from '../../state/reducer';
import { ME, ROOM_WINDOW } from '../../test/roomWindow';
import { BOB, bobInRoom, serveProfile, whoisDesk } from '../../test/whoisDesk';

/** The room is the second window, after the status window; the whois opens as the third. */
const FOCUS_ROOM = '/win 2';

describe('the actions of a Matrix whois', () => {
  beforeEach(() => {
    serveProfile({ displayname: 'Bob Ross' });
  });

  it('offers Message, Kick and Ban to somebody with the power for them over a member', async () => {
    showWhois(whoisDesk(100), bobInRoom());
    await screen.findByText('Bob Ross');

    expect(actionNames()).toStrictEqual(['Message', 'Verify', 'Kick', 'Ban']);
  });

  it('offers Invite instead of Kick for somebody who left', async () => {
    showWhois(whoisDesk(100, 'leave'), bobInRoom());
    await screen.findByText('Bob Ross');

    expect(actionNames()).toStrictEqual(['Message', 'Verify', 'Invite', 'Ban']);
  });

  it('offers only Message and Verify without the power for the rest', async () => {
    showWhois(whoisDesk(0), bobInRoom());
    await screen.findByText('Bob Ross');

    expect(actionNames()).toStrictEqual(['Message', 'Verify']);
  });

  it('offers only Message and Verify when the whois was not asked for from a room', async () => {
    showWhois(whoisDesk(100), bobInRoom({ roomId: null }));
    await screen.findByText('Bob Ross');

    expect(actionNames()).toStrictEqual(['Message', 'Verify']);
  });

  it('offers only Message and Verify when the window of that room has been closed', async () => {
    const closed = appReducer(whoisDesk(100), {
      type: 'windows',
      action: { type: 'close', id: ROOM_WINDOW },
    });
    showWhois(closed, bobInRoom());
    await screen.findByText('Bob Ross');

    expect(actionNames()).toStrictEqual(['Message', 'Verify']);
  });

  it('offers only Verify against oneself', async () => {
    serveProfile({ displayname: 'Lain' });
    showWhois(whoisDesk(100), bobInRoom({ userId: ME }));
    await screen.findByText('Lain', { selector: 'p' });

    expect(actionNames()).toStrictEqual(['Verify']);
  });

  it('runs /verify for the user on Verify', async () => {
    const run = runnerAnswering({ ok: true });
    showWhois(whoisDesk(100), bobInRoom(), run);
    await screen.findByText('Bob Ross');

    fireEvent.click(screen.getByRole('button', { name: 'Verify' }));

    expect(run).toHaveBeenCalledExactlyOnceWith([`/verify ${BOB}`]);
  });

  it('runs /verify for oneself on Verify of the own whois', async () => {
    serveProfile({ displayname: 'Lain' });
    const run = runnerAnswering({ ok: true });
    showWhois(whoisDesk(100), bobInRoom({ userId: ME }), run);
    await screen.findByText('Lain', { selector: 'p' });

    fireEvent.click(screen.getByRole('button', { name: 'Verify' }));

    expect(run).toHaveBeenCalledExactlyOnceWith([`/verify ${ME}`]);
  });

  it('runs /query for Message', async () => {
    const run = runnerAnswering({ ok: true });
    showWhois(whoisDesk(100), bobInRoom(), run);
    await screen.findByText('Bob Ross');

    fireEvent.click(screen.getByRole('button', { name: 'Message' }));

    expect(run).toHaveBeenCalledWith([`/query ${BOB}`]);
  });

  it.each([
    ['Kick', 'kick', 'join'],
    ['Ban', 'ban', 'join'],
    ['Invite', 'invite', 'leave'],
  ])('focuses the room, then runs the line of %s', async (label, command, membership) => {
    const run = runnerAnswering({ ok: true });
    showWhois(whoisDesk(100, membership), bobInRoom(), run);
    await screen.findByText('Bob Ross');

    fireEvent.click(screen.getByRole('button', { name: label }));

    expect(run).toHaveBeenCalledWith([FOCUS_ROOM, `/${command} ${BOB}`]);
  });

  it('says what the command refused', async () => {
    const run = runnerAnswering({ ok: false, message: 'No such command' });
    showWhois(whoisDesk(100), bobInRoom(), run);
    await screen.findByText('Bob Ross');

    fireEvent.click(screen.getByRole('button', { name: 'Message' }));

    await screen.findByText('No such command');

    expect(run).toHaveBeenCalledTimes(1);
  });

  it('forgets a refusal once a line goes through', async () => {
    const run = runnerAnswering({ ok: false, message: 'No such command' });
    showWhois(whoisDesk(100), bobInRoom(), run);
    await screen.findByText('Bob Ross');
    fireEvent.click(screen.getByRole('button', { name: 'Message' }));
    await screen.findByText('No such command');

    run.mockResolvedValue({ ok: true });
    fireEvent.click(screen.getByRole('button', { name: 'Message' }));

    await waitFor(() => {
      expect(screen.queryByText('No such command')).toBeNull();
    });
  });
});
