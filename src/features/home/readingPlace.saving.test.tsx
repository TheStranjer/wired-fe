/**
 * Tests for taking the home window's place as it is read (decision 22): the
 * scroll-stop debounce, attention, and the writes made on leaving.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import type { JSX } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { windowKind } from './windowKind';
import { capabilitiesOn } from '../../capabilities/testCapabilities';
import { initialAppState } from '../../state/appState';
import { type AppAction, appReducer } from '../../state/reducer';
import { AppStateProvider, useAppDispatch } from '../../state/StateContext';
import { signedInOn } from '../../test/backendSessions';
import { status } from '../../test/fixtures';
import {
  ACCOUNT,
  fakeEntryView,
  manualAfter,
  memoryPlaces,
  memoryStore,
  serveHomePages,
  serveMarkers,
} from '../../test/readingPlace';
import { ReadingPlacesProvider } from '../../views/ReadingPlaces';
import { type WindowRef, windowId } from '../../windows/model';

const HOME: WindowRef = { kind: 'home', accountKey: ACCOUNT.key, target: null };
const NOTIFS: WindowRef = { kind: 'notifications', accountKey: ACCOUNT.key, target: null };
const WINDOW = windowId(HOME);

const OPENED: readonly AppAction[] = [
  ...signedInOn(ACCOUNT, capabilitiesOn('wired', ['homeMarker'])),
  { type: 'windows', action: { type: 'open', ref: HOME, title: 'home' } },
];

/** Another window takes the focused pane, leaving home unattended. */
const ELSEWHERE: AppAction = {
  type: 'windows',
  action: { type: 'open', ref: NOTIFS, title: 'notifs' },
};

/** A post arriving, as the stream delivers it. */
function Arrive(): JSX.Element {
  const dispatch = useAppDispatch();
  return (
    <button
      onClick={() => {
        dispatch({ type: 'statuses', windowId: WINDOW, statuses: [status('106')], where: 'newer' });
      }}
      type="button"
    >
      arrive
    </button>
  );
}

/** Show the home window reading entry `bottom`, once its first post is in. */
async function show(bottom: string | null = '104', actions = OPENED) {
  serveHomePages([['105', '104', '103']]);
  const markers = serveMarkers();
  const entries = fakeEntryView();
  entries.seen.bottom = bottom;
  const timer = manualAfter();
  const store = memoryPlaces();
  const { Component } = windowKind;
  render(
    <AppStateProvider initial={actions.reduce(appReducer, initialAppState())}>
      <ReadingPlacesProvider
        after={timer.after}
        profiles={memoryStore()}
        store={store}
        view={entries.view}
      >
        <Component windowId={WINDOW} />
        <Arrive />
      </ReadingPlacesProvider>
    </AppStateProvider>,
  );
  await screen.findByText('105');

  await expect.poll(() => markers.reads).toHaveLength(1);

  const place = (): string | undefined => store.get(ACCOUNT.key, 'home');
  /** Let the scroll rest for a second. */
  const rest = (): void => {
    timer.run(1000);
  };
  /** Scroll to where entry `id` is at the bottom. */
  const scroll = (id: string): void => {
    entries.seen.bottom = id;
    fireEvent.scroll(screen.getByRole('log', { name: 'home' }));
  };
  return { markers, timer, place, rest, scroll, entries };
}

/** {@link show}, with the place the first load leaves already taken. */
async function read() {
  const shown = await show();
  await vi.waitFor(() => {
    shown.rest();

    expect(shown.place()).toBe('104');
  });
  return shown;
}

describe('saving the home place', () => {
  it('stores the place a second after scrolling stops', async () => {
    const { timer, place, rest, scroll } = await read();

    scroll('104');
    scroll('105');

    expect(timer.waiting(1000)).toBe(1);
    expect(place()).toBe('104');

    rest();

    expect(place()).toBe('105');
  });

  it('never stores an older place', async () => {
    const { place, rest, scroll } = await read();

    scroll('103');
    rest();

    expect(place()).toBe('104');
  });

  it('advances as posts arrive under an attended window', async () => {
    const { place, rest, entries } = await read();
    entries.seen.bottom = '106';

    fireEvent.click(screen.getByRole('button', { name: 'arrive' }));
    rest();

    expect(place()).toBe('106');
  });

  it('writes to the server when 30 s have passed', async () => {
    const { markers, timer } = await read();

    timer.run(30_000);

    await expect.poll(() => markers.writes).toStrictEqual([{ home: { last_read_id: '104' } }]);
  });

  it('writes at once when the tab is hidden, not when it is shown', async () => {
    const { markers } = await read();
    const fetched = vi.spyOn(globalThis, 'fetch');

    fireEvent(document, new Event('visibilitychange'));

    expect(fetched).not.toHaveBeenCalled();

    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    fireEvent(document, new Event('visibilitychange'));

    expect(fetched.mock.calls[0]?.[1]).toMatchObject({ keepalive: true });

    await expect.poll(() => markers.writes).toHaveLength(1);
  });

  it('writes at once on pagehide', async () => {
    const { markers } = await read();

    fireEvent(window, new Event('pagehide'));

    await expect.poll(() => markers.writes).toStrictEqual([{ home: { last_read_id: '104' } }]);
  });

  it('does not advance as an unfocused window follows, only as it is scrolled', async () => {
    const { timer, place, rest, scroll } = await show('104', [...OPENED, ELSEWHERE]);

    fireEvent.click(screen.getByRole('button', { name: 'arrive' }));

    expect(timer.waiting(1000)).toBe(0);
    expect(place()).toBeUndefined();

    await vi.waitFor(() => {
      scroll('105');
      rest();

      expect(place()).toBe('105');
    });
  });

  it('does not advance in a hidden tab', async () => {
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    const { timer, scroll } = await show();

    scroll('105');

    expect(timer.waiting(1000)).toBe(0);
  });

  it('stores nothing while no entry is fully visible', async () => {
    const { place, rest, scroll, entries } = await show(null);

    scroll('105');
    entries.seen.bottom = null;
    rest();

    expect(place()).toBeUndefined();
  });
});
