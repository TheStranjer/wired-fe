/**
 * Tests for taking the reader back to their place in the home window
 * (decision 22).
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { useState, type JSX } from 'react';
import { describe, expect, it } from 'vitest';

import { windowKind } from './windowKind';
import type { FeatureFlag } from '../../capabilities/capabilities';
import { capabilitiesOn } from '../../capabilities/testCapabilities';
import { initialAppState } from '../../state/appState';
import { type AppAction, appReducer } from '../../state/reducer';
import { AppStateProvider } from '../../state/StateContext';
import { signedInOn } from '../../test/backendSessions';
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
const WINDOW = windowId(HOME);
const TOO_FAR = 'Your reading place is further back than the last 200 posts.';

/** Seven pages of two posts each, ids 20 down to 7. */
const SEVEN = Array.from({ length: 7 }, (_, page) => [
  String(20 - page * 2),
  String(19 - page * 2),
]);

/** The home window, which a button hides and shows again. */
function Pane(): JSX.Element {
  const [shown, setShown] = useState(true);
  const { Component } = windowKind;
  return (
    <>
      <button
        onClick={() => {
          setShown((was) => !was);
        }}
        type="button"
      >
        toggle
      </button>
      {shown ? <Component windowId={WINDOW} /> : null}
    </>
  );
}

/** What a test sets up before the window shows. */
type Setup = {
  readonly flags?: readonly FeatureFlag[];
  readonly local?: string;
  readonly actions?: readonly AppAction[];
};

/** Show the home window, signed in with `flags`, keeping `local` as its place. */
function show({ flags = ['homeMarker'], local, actions }: Setup = {}) {
  const entries = fakeEntryView();
  const store = memoryPlaces();
  if (local !== undefined) {
    store.set(ACCOUNT.key, 'home', local);
  }
  const timer = manualAfter();
  const state = [
    ...(actions ?? signedInOn(ACCOUNT, capabilitiesOn('wired', flags))),
    { type: 'windows', action: { type: 'open', ref: HOME, title: 'home' } } as const,
  ].reduce(appReducer, initialAppState());
  render(
    <AppStateProvider initial={state}>
      <ReadingPlacesProvider
        after={timer.after}
        profiles={memoryStore()}
        store={store}
        view={entries.view}
      >
        <Pane />
      </ReadingPlacesProvider>
    </AppStateProvider>,
  );
  return { ...entries, timer };
}

describe('restoring the home place', () => {
  it('puts a place in the first page at the bottom', async () => {
    serveHomePages([['105', '104', '103']]);
    serveMarkers({ home: '104' });

    const { scrolledTo } = show();

    await expect.poll(() => scrolledTo).toStrictEqual(['104']);
  });

  it('pages older until it finds a place three pages back', async () => {
    const asked = serveHomePages(SEVEN);
    serveMarkers({ home: '13' });

    const { scrolledTo } = show();

    await expect.poll(() => scrolledTo).toStrictEqual(['13']);
    expect(asked).toStrictEqual([null, '19', '17', '15']);
  });

  it('gives up after five pages, says so and stays at the bottom', async () => {
    const asked = serveHomePages(SEVEN);
    serveMarkers({ home: '7' });

    const { scrolledTo } = show();

    const line = await screen.findByText(TOO_FAR);

    expect(line).toBeInTheDocument();
    expect(asked).toHaveLength(5);
    expect(scrolledTo).toStrictEqual([]);
  });

  it.each([
    ['server', '104', '103'],
    ['local', '103', '104'],
  ])('uses the newer place when it is the %s one', async (_name, server, local) => {
    serveHomePages([['105', '104', '103']]);
    serveMarkers({ home: server });

    const { scrolledTo } = show({ local });

    await expect.poll(() => scrolledTo).toStrictEqual(['104']);
  });

  it('uses the local place alone where the server keeps no home marker', async () => {
    serveHomePages([['105', '104', '103']]);
    const markers = serveMarkers({ home: '105' });

    const { scrolledTo } = show({ flags: [], local: '103' });

    await expect.poll(() => scrolledTo).toStrictEqual(['103']);
    expect(markers.reads).toStrictEqual([]);
  });

  it('restores a window only once a session', async () => {
    serveHomePages([['105', '104', '103']]);
    const markers = serveMarkers({ home: '104' });
    const { scrolledTo } = show();

    await expect.poll(() => scrolledTo).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'toggle' }));
    fireEvent.click(screen.getByRole('button', { name: 'toggle' }));

    const newest = await screen.findByText('105');

    expect(newest).toBeInTheDocument();
    expect(scrolledTo).toStrictEqual(['104']);
    expect(markers.reads).toHaveLength(1);
  });

  it('stays at the bottom, silently, with no place stored', async () => {
    serveHomePages([['105']]);
    const markers = serveMarkers();

    const { scrolledTo } = show();

    await expect.poll(() => markers.reads).toHaveLength(1);

    const newest = await screen.findByText('105');

    expect(newest).toBeInTheDocument();
    expect(scrolledTo).toStrictEqual([]);
  });

  it('says nothing in an empty timeline', async () => {
    serveHomePages([[]]);
    serveMarkers({ home: '104' });

    const { timer } = show();

    // Nothing follows in an empty window: this task is the finished restore's.
    await expect.poll(() => timer.waiting(1000)).toBe(1);
    expect(screen.queryByText(TOO_FAR)).not.toBeInTheDocument();
  });

  it('stops quietly when an older page fails', async () => {
    const asked = serveHomePages([['105', '104'], null]);
    serveMarkers({ home: '7' });

    const { scrolledTo } = show();

    const failed = await screen.findByText(/HTTP 500/u);

    expect(failed).toBeInTheDocument();
    expect(asked).toStrictEqual([null, '104']);
    expect(screen.queryByText(TOO_FAR)).not.toBeInTheDocument();
    expect(scrolledTo).toStrictEqual([]);
  });

  it('keeps no place for a window without an account', async () => {
    const markers = serveMarkers();

    show({ actions: [] });

    const notice = await screen.findByText('No account for this window');

    expect(notice).toBeInTheDocument();
    expect(markers.reads).toStrictEqual([]);
  });
});
