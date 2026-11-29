/**
 * Tests for MatrixMemberList (WFE-378): joined members only, each with a
 * presence dot named for screen readers, the status message when set, offline
 * for a member nobody sent a presence for, and display names disambiguated.
 */
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { MatrixMemberList } from './MatrixMemberList';
import { applyMemberEvents, emptyMembers } from '../state/matrixMembers';
import { applyPresenceEvents } from '../state/matrixPresence';

/** An `m.room.member` event. */
function member(userId: string, membership: string, displayname?: string) {
  return {
    type: 'm.room.member',
    state_key: userId,
    content: { membership, ...(displayname === undefined ? {} : { displayname }) },
  };
}

const MEMBERS = applyMemberEvents(emptyMembers(), [
  member('@lain:wired.example', 'join', 'Lain'),
  member('@bob:wired.example', 'join', 'Bob'),
  member('@eve:wired.example', 'join', 'Lain'),
  member('@gone:wired.example', 'leave', 'Gone'),
  member('@new:wired.example', 'join'),
]);

const PRESENCE = applyPresenceEvents(new Map(), [
  { type: 'm.presence', sender: '@lain:wired.example', content: { presence: 'online' } },
  {
    type: 'm.presence',
    sender: '@bob:wired.example',
    content: { presence: 'unavailable', status_msg: 'at lunch' },
  },
  { type: 'm.presence', sender: '@gone:wired.example', content: { presence: 'online' } },
]);

/** The {@link index}th row of the rendered list. */
function row(index: number): HTMLElement {
  const found = screen.getAllByRole('listitem')[index];
  if (found === undefined) {
    throw new Error(`no row ${String(index)}`);
  }
  return found;
}

describe(MatrixMemberList, () => {
  it('lists the joined members only, as a labelled list', () => {
    render(<MatrixMemberList members={MEMBERS} presence={PRESENCE} />);

    const items = within(screen.getByRole('list', { name: 'Members' })).getAllByRole('listitem');

    expect(items).toHaveLength(4);
    expect(screen.queryByText('Gone')).not.toBeInTheDocument();
  });

  it('names each dot by the presence of its member', () => {
    render(<MatrixMemberList members={MEMBERS} presence={PRESENCE} />);

    expect(within(row(0)).getByRole('img', { name: 'online' })).toBeInTheDocument();
    expect(within(row(1)).getByRole('img', { name: 'away' })).toBeInTheDocument();
    expect(within(row(2)).getByRole('img', { name: 'offline' })).toBeInTheDocument();
    expect(within(row(3)).getByRole('img', { name: 'offline' })).toBeInTheDocument();
  });

  it('shows the status message of a member who set one, and none for the rest', () => {
    render(<MatrixMemberList members={MEMBERS} presence={PRESENCE} />);

    expect(within(row(1)).getByText('at lunch')).toBeInTheDocument();
    expect(within(row(0)).queryByText('at lunch')).not.toBeInTheDocument();
    expect(screen.getAllByText('at lunch')).toHaveLength(1);
  });

  it('shows names the way the room does: a shared name carries the user id', () => {
    render(<MatrixMemberList members={MEMBERS} presence={PRESENCE} />);

    expect(screen.getByText('Lain (@lain:wired.example)')).toBeInTheDocument();
    expect(screen.getByText('Lain (@eve:wired.example)')).toBeInTheDocument();
    expect(screen.getByText('Bob')).toBeInTheDocument();
    expect(screen.getByText('@new:wired.example')).toBeInTheDocument();
  });
});
