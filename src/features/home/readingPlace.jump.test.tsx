/**
 * Tests for a home window taken to a place read elsewhere (decision 22).
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { useState, type JSX } from 'react';
import { describe, expect, it } from 'vitest';

import { windowKind } from './windowKind';
import { capabilitiesOn } from '../../capabilities/testCapabilities';
import { initialAppState } from '../../state/appState';
import { appReducer } from '../../state/reducer';
import { AppStateProvider } from '../../state/StateContext';
import { signedInOn } from '../../test/backendSessions';
import { HOME_ID, OPEN_HOME } from '../../test/placeSync';
import {
  ACCOUNT,
  fakeEntryView,
  manualAfter,
  memoryPlaces,
  memoryStore,
  serveHomePages,
  serveMarkers,
} from '../../test/readingPlace';
import { ReadingPlacesProvider, useReadingPlaces } from '../../views/ReadingPlaces';

const TOO_FAR = 'Your reading place is further back than the last 200 posts.';
const ACTIONS = [...signedInOn(ACCOUNT, capabilitiesOn('wired', ['homeMarker'])), OPEN_HOME];

/** The home window, buttons that ask it to jump, and one that opens it. */
function Pane(props: { readonly place: string; readonly shown: boolean }): JSX.Element {
  const places = useReadingPlaces();
  const [shown, setShown] = useState(props.shown);
  const { Component } = windowKind;
  return (
    <>
      <button
        onClick={() => {
          const jump = { accountKey: ACCOUNT.key, place: props.place, catchUp: shown };
          places?.screens.jump(HOME_ID, jump);
        }}
        type="button"
      >
        jump
      </button>
      <button
        onClick={() => {
          setShown(true);
        }}
        type="button"
      >
        open
      </button>
      {shown ? <Component windowId={HOME_ID} /> : null}
    </>
  );
}

/** Show the window, or wait to open it, with a button jumping to `place`. */
function show(place: string, shown = true) {
  const entries = fakeEntryView();
  render(
    <AppStateProvider initial={ACTIONS.reduce(appReducer, initialAppState())}>
      <ReadingPlacesProvider
        after={manualAfter().after}
        profiles={memoryStore()}
        store={memoryPlaces()}
        view={entries.view}
      >
        <Pane place={place} shown={shown} />
      </ReadingPlacesProvider>
    </AppStateProvider>,
  );
  return entries;
}

/** Press the button called `name`. */
function press(name: string): void {
  fireEvent.click(screen.getByRole('button', { name }));
}

describe('jumping in the home window', () => {
  it('puts a loaded entry at the bottom, and does it again when asked again', async () => {
    serveHomePages([['105', '104', '103']]);
    serveMarkers();
    const { scrolledTo } = show('105');
    await screen.findByText('103');

    press('jump');

    await expect.poll(() => scrolledTo).toStrictEqual(['105']);

    press('jump');

    await expect.poll(() => scrolledTo).toStrictEqual(['105', '105']);
  });

  it('catches up first for an entry newer than all it holds', async () => {
    const asked = serveHomePages([
      ['105', '104'],
      ['108', '107', '105'],
    ]);
    serveMarkers();
    const { scrolledTo } = show('107');
    await screen.findByText('104');

    press('jump');

    await expect.poll(() => scrolledTo).toStrictEqual(['107']);
    expect(asked).toHaveLength(2);
  });

  it('pages older to the entry', async () => {
    serveHomePages([
      ['110', '109'],
      ['108', '107'],
    ]);
    serveMarkers({ home: '110' });
    const { scrolledTo } = show('107');

    await expect.poll(() => scrolledTo).toStrictEqual(['110']);

    press('jump');

    await expect.poll(() => scrolledTo).toStrictEqual(['110', '107']);
  });

  it('says when the entry is further back than five pages', async () => {
    serveHomePages([['20'], ['19'], ['18'], ['17'], ['16'], ['15']]);
    serveMarkers();
    show('7');
    await screen.findByText('20');

    press('jump');

    const line = await screen.findByText(TOO_FAR);

    expect(line).toBeInTheDocument();
  });

  it('goes where a window being opened was asked to, not to its own place', async () => {
    serveHomePages([['105', '104', '103']]);
    serveMarkers({ home: '104' });
    const { scrolledTo } = show('103', false);

    press('jump');
    press('open');

    await expect.poll(() => scrolledTo).toStrictEqual(['103']);
  });
});
