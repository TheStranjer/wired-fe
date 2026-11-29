/**
 * Tests for the rooms window kind (WFE-368): the empty state line, the three
 * groups, the unread and highlight marks, the sort, and a row click opening
 * the room's window as the click places it (plain, Ctrl or Cmd, Shift, middle).
 */
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { windowKind } from './windowKind';
import { type AppState, initialAppState } from '../../state/appState';
import { appReducer } from '../../state/reducer';
import { roomsWindowOpen } from '../../state/roomsWindow';
import { AppStateProvider } from '../../state/StateContext';
import { type RoomsSync, roomsDesk, syncedRooms } from '../../test/matrixRooms';
import { PLACEMENT_PROBE, PlacementProbe } from '../../test/placementProbe';

/** Renders the rooms window of {@link state}, with the placement probe beside it. */
function renderRooms(state: AppState, windowId: string): void {
  const { Component } = windowKind;
  render(
    <AppStateProvider initial={state}>
      <Component windowId={windowId} />
      <PlacementProbe />
    </AppStateProvider>,
  );
}

/** Renders lain's rooms window after one sync of {@link sync}. */
function renderSynced(sync: RoomsSync): void {
  const { state, windowId } = roomsDesk(sync);
  renderRooms(state, windowId);
}

const SYNC: RoomsSync = {
  join: {
    '!a:x': { name: 'general', at: 10, unread: 3 },
    '!b:x': { name: 'bob', at: 30, unread: 1, highlight: 1 },
    '!c:x': { name: 'lounge', at: 20 },
  },
  invite: { '!i:x': { name: 'secret', inviter: '@eve:wired.example' } },
  direct: ['!b:x'],
};

/** What the probe says about where the windows are. */
function placed(): HTMLElement {
  return screen.getByRole('region', { name: PLACEMENT_PROBE });
}

describe('the rooms window', () => {
  it('has its own title as the topic line', () => {
    const { state, windowId } = roomsDesk(SYNC);
    const win = state.windows.windows.find((candidate) => candidate.id === windowId);

    expect(win === undefined ? null : windowKind.topic(win, state)).toBe('rooms');
  });

  it('says so when the account has no rooms and no invites', () => {
    renderSynced({});

    expect(screen.getByText('No rooms yet. Join one or accept an invite.')).toBeVisible();
  });

  it('says so for a window that does not exist', () => {
    renderRooms(initialAppState(), 'rooms:-:-');

    expect(screen.getByText('No rooms yet. Join one or accept an invite.')).toBeVisible();
  });

  it('says so for a window without an account', () => {
    const open = roomsWindowOpen('x');
    const state = appReducer(initialAppState(), {
      type: 'windows',
      action: { ...open, ref: { ...open.ref, accountKey: null } },
    });

    renderRooms(state, 'rooms:-:-');

    expect(screen.getByText('No rooms yet. Join one or accept an invite.')).toBeVisible();
  });

  it('lists the rooms of an account that is not signed in', () => {
    const open = roomsWindowOpen('x');
    const opened = appReducer(initialAppState(), { type: 'windows', action: open });
    const state = appReducer(opened, syncedRooms('x', { join: { '!a:x': { name: 'general' } } }));

    renderRooms(state, 'rooms:x:-');

    expect(screen.getByRole('button', { name: 'general' })).toBeVisible();
  });

  it('lists invites, direct messages and rooms in three groups', () => {
    renderSynced(SYNC);

    const invites = screen.getByRole('region', { name: 'Invites' });
    const direct = screen.getByRole('region', { name: 'Direct messages' });
    const rooms = screen.getByRole('region', { name: 'Rooms' });

    expect(within(invites).getByText('secret')).toBeVisible();
    expect(within(direct).getAllByRole('button')).toHaveLength(1);
    expect(within(direct).getByRole('button', { name: /^bob/ })).toBeVisible();
    expect(within(rooms).getAllByRole('button')).toHaveLength(2);
  });

  it('names the inviter beside the invited room', () => {
    renderSynced(SYNC);

    expect(screen.getByText('invited by @eve:wired.example')).toBeVisible();
  });

  it('names no inviter when the invite does not say', () => {
    renderSynced({ invite: { '!i:x': { name: 'secret' } } });

    expect(screen.getByText('secret')).toBeVisible();
    expect(screen.queryByText(/invited by/)).not.toBeInTheDocument();
  });

  it('leaves out a group with nothing in it', () => {
    renderSynced({ join: { '!a:x': { name: 'general' } } });

    expect(screen.getByRole('region', { name: 'Rooms' })).toBeVisible();
    expect(screen.queryByRole('region', { name: 'Invites' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Direct messages' })).not.toBeInTheDocument();
  });

  it('sorts the rooms by the newest event', () => {
    renderSynced(SYNC);

    const rooms = within(screen.getByRole('region', { name: 'Rooms' }));

    expect(rooms.getAllByRole('button').map((button) => button.textContent)).toStrictEqual([
      'lounge',
      'general3',
    ]);
  });

  it('shows the unread count and says when a room mentions the user', () => {
    renderSynced(SYNC);

    expect(screen.getByRole('button', { name: 'general, 3 unread' })).toHaveTextContent('3');
    expect(screen.getByRole('button', { name: 'bob, 1 unread, mentions you' })).toHaveTextContent(
      '1!',
    );
    expect(screen.getByRole('button', { name: 'lounge' })).toHaveTextContent(/^lounge$/);
  });
});

describe('a click on a room', () => {
  it('opens the room in the focused pane on a plain click', () => {
    renderSynced(SYNC);

    fireEvent.click(screen.getByRole('button', { name: /^general/ }));

    expect(placed()).toHaveTextContent('panes: general | floats: -');
  });

  it('opens the room in a vsplit with Shift', () => {
    renderSynced(SYNC);

    fireEvent.click(screen.getByRole('button', { name: /^general/ }), { shiftKey: true });

    expect(placed()).toHaveTextContent('panes: rooms, general | floats: -');
  });

  it('opens the room in a float with Ctrl', () => {
    renderSynced(SYNC);

    fireEvent.click(screen.getByRole('button', { name: /^general/ }), { ctrlKey: true });

    expect(placed()).toHaveTextContent('panes: rooms | floats: general');
  });

  it('opens the room in a float with Cmd', () => {
    renderSynced(SYNC);

    fireEvent.click(screen.getByRole('button', { name: /^general/ }), { metaKey: true });

    expect(placed()).toHaveTextContent('panes: rooms | floats: general');
  });

  it('opens the room hidden on a middle click', () => {
    renderSynced(SYNC);

    fireEvent(
      screen.getByRole('button', { name: /^general/ }),
      new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 }),
    );

    expect(placed()).toHaveTextContent('panes: rooms | floats: -');
  });

  it('follows the per-kind setting on a plain click', () => {
    const { state, windowId } = roomsDesk(SYNC);
    const settings = { ...state.settings, openInByKind: { room: 'float' } } as const;
    renderRooms({ ...state, settings }, windowId);

    fireEvent.click(screen.getByRole('button', { name: /^general/ }));

    expect(placed()).toHaveTextContent('panes: rooms | floats: general');
  });
});
