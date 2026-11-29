/**
 * Tests for the room members window (WFE-379): the groups by power with the
 * invited last, the full list fetched on open when the roster is partial and
 * not when it is complete, the loading and failure notices, the presence dot,
 * and a click on a row running `/whois` through the line runner.
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { type Mock, describe, expect, it, vi } from 'vitest';

import { RoomMembersWindow } from './RoomMembersWindow';
import type { AppState } from '../../state/appState';
import { appReducer } from '../../state/reducer';
import { AppStateProvider } from '../../state/StateContext';
import { MATRIX_PROFILE } from '../../test/matrixSession';
import {
  MEMBERS_WINDOW,
  memberEvent,
  membersDesk,
  presenceAction,
  refuseMembers,
  serveMembers,
} from '../../test/roomMembersDesk';
import { ACCOUNT, ROOM_ID, roomSync, stateEvent } from '../../test/roomWindow';
import {
  type LineOutcome,
  type LineRunner,
  LineRunnerProvider,
} from '../../views/LineRunnerContext';

const ZED = '@zed:wired.example';
const MIA = '@mia:wired.example';
const AL = '@al:wired.example';
const IVY = '@ivy:wired.example';

const POWER = stateEvent('$pl', 'm.room.power_levels', { users: { [ZED]: 100, [MIA]: 50 } });

/** What `/sync` knew before the full list: the two with power. */
const PARTIAL = roomSync({
  state: [POWER, memberEvent(ZED, 'join', 'Zed'), memberEvent(MIA, 'join', 'Mia')],
});

/** What the homeserver answers to the full list. */
const FULL = [
  memberEvent(ZED, 'join', 'Zed'),
  memberEvent(MIA, 'join', 'Mia'),
  memberEvent(AL, 'join', 'Al'),
  memberEvent(IVY, 'invite', 'Ivy'),
];

/** A runner that answers {@link outcome} and records the lines. */
function runnerAnswering(outcome: LineOutcome): Mock<LineRunner> {
  return vi.fn<LineRunner>(async () => await Promise.resolve(outcome));
}

/** The window of {@link state}, with {@link run} as the line runner. */
function show(state: AppState, run: LineRunner = runnerAnswering({ ok: true })): void {
  render(
    <AppStateProvider initial={state}>
      <LineRunnerProvider runner={run}>
        <RoomMembersWindow windowId={MEMBERS_WINDOW} />
      </LineRunnerProvider>
    </AppStateProvider>,
  );
}

/** The names of the members each list holds, by the list's name. */
function listed(name: string): readonly string[] {
  return within(screen.getByRole('list', { name }))
    .getAllByRole('button')
    .map((button) => button.textContent);
}

describe('the full list', () => {
  it('is fetched on open with the account token', async () => {
    const tokens = serveMembers(FULL);

    show(membersDesk(PARTIAL));
    await screen.findByRole('list', { name: 'Invited' });

    expect(tokens).toStrictEqual([`Bearer ${ACCOUNT.token}`]);
    expect(screen.queryByText('Loading all members…')).toBeNull();
  });

  it('is grouped by power, the invited last', async () => {
    serveMembers(FULL);

    show(membersDesk(PARTIAL));
    await screen.findByRole('list', { name: 'Invited' });

    expect(listed('Admins')).toStrictEqual([`Zed${ZED}`]);
    expect(listed('Moderators')).toStrictEqual([`Mia${MIA}`]);
    expect(listed('Members')).toStrictEqual([`Al${AL}`]);
    expect(listed('Invited')).toStrictEqual([`Ivy${IVY}`]);
  });

  it('says it is loading while the rest of the members are on their way', async () => {
    serveMembers(FULL);

    show(membersDesk(PARTIAL));

    expect(screen.getByText('Loading all members…')).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Admins' })).toBeInTheDocument();

    await screen.findByRole('list', { name: 'Invited' });
  });

  it('is not fetched when the roster is already complete', () => {
    const fetched = vi.spyOn(globalThis, 'fetch');
    const desk = membersDesk(PARTIAL);
    const complete = appReducer(desk, {
      type: 'matrixMembersLoaded',
      accountKey: ACCOUNT.key,
      roomId: ROOM_ID,
      events: [],
    });

    show(complete);

    expect(fetched).not.toHaveBeenCalled();
    expect(screen.queryByText('Loading all members…')).toBeNull();
    expect(screen.getByRole('list', { name: 'Admins' })).toBeInTheDocument();

    fetched.mockRestore();
  });

  it('says why when the homeserver refuses, and keeps the members it has', async () => {
    refuseMembers();

    show(membersDesk(PARTIAL));

    await screen.findByText('Could not load every member: Matrix error M_FORBIDDEN: Not allowed');

    expect(screen.getByRole('list', { name: 'Admins' })).toBeInTheDocument();
  });

  it('says why when the account has no Matrix homeserver to ask', () => {
    const desk = membersDesk(PARTIAL);
    const without = appReducer(desk, {
      type: 'profile',
      profile: {
        ...MATRIX_PROFILE,
        capabilities: { ...MATRIX_PROFILE.capabilities, matrix: null },
      },
    });

    show(without);

    expect(
      screen.getByText(
        "Could not load every member: Not connected to this account's Matrix server",
      ),
    ).toBeInTheDocument();
  });
});

describe('a member row', () => {
  it('shows the user id once when there is no display name', async () => {
    serveMembers([memberEvent(AL, 'join')]);

    show(membersDesk(roomSync({ state: [memberEvent(AL, 'join')] })));

    await screen.findByRole('button', { name: AL });
    await waitFor(() => {
      expect(screen.queryByText('Loading all members…')).toBeNull();
    });

    expect(listed('Members')).toStrictEqual([AL]);
  });

  it('carries a presence dot when /sync reported the presence', async () => {
    serveMembers(FULL);
    const desk = appReducer(membersDesk(PARTIAL), presenceAction(ZED, 'unavailable'));

    show(desk);

    await screen.findByRole('button', { name: /Zed.*away/u });

    expect(within(screen.getByRole('button', { name: /Mia/u })).queryByRole('img')).toBeNull();
  });

  it('runs /whois for the member when clicked', async () => {
    serveMembers(FULL);
    const run = runnerAnswering({ ok: true });
    show(membersDesk(PARTIAL), run);

    fireEvent.click(await screen.findByRole('button', { name: /Zed/u }));

    expect(run).toHaveBeenCalledWith([`/whois ${ZED}`]);
  });

  it('says what the command refused, until a click goes through', async () => {
    serveMembers(FULL);
    const run = vi
      .fn<LineRunner>()
      .mockResolvedValueOnce({ ok: false, message: 'No such user' })
      .mockResolvedValueOnce({ ok: true });
    show(membersDesk(PARTIAL), run);
    const row = await screen.findByRole('button', { name: /Zed/u });

    fireEvent.click(row);

    await screen.findByText('No such user');
    fireEvent.click(row);

    await waitFor(() => {
      expect(screen.queryByText('No such user')).toBeNull();
    });
  });
});

describe('a room that is not there', () => {
  it('says so for a room /sync has not delivered', () => {
    show(membersDesk());

    expect(screen.getByText('This room is not available')).toBeInTheDocument();
  });

  it('says so for a window that is not open', () => {
    render(
      <AppStateProvider initial={membersDesk(PARTIAL)}>
        <RoomMembersWindow windowId="roomMembers:gone" />
      </AppStateProvider>,
    );

    expect(screen.getByText('This room is not available')).toBeInTheDocument();
  });
});
