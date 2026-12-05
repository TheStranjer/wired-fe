/**
 * Tests for a feed taken to a place of a home it merges (decision 22).
 */
import { fireEvent, render, screen } from '@testing-library/react';
import type { JSX } from 'react';
import { describe, expect, it } from 'vitest';

import { windowKind } from './windowKind';
import { capabilitiesOn } from '../../capabilities/testCapabilities';
import { initialAppState } from '../../state/appState';
import { feedWindowOpen } from '../../state/feedWindow';
import { appReducer } from '../../state/reducer';
import { AppStateProvider } from '../../state/StateContext';
import { signedInOn } from '../../test/backendSessions';
import { HOME_FEED, OPEN_FEED } from '../../test/placeSync';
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
import { windowId } from '../../windows/model';

const OPENED = feedWindowOpen(HOME_FEED);
const WINDOW = OPENED.type === 'open' ? windowId(OPENED.ref) : '';
const ACTIONS = [...signedInOn(ACCOUNT, capabilitiesOn('wired', ['homeMarker'])), ...OPEN_FEED];

/** The feed window and a button asking it to jump to `place`. */
function Pane({ place }: { readonly place: string }): JSX.Element {
  const places = useReadingPlaces();
  const { Component } = windowKind;
  return (
    <>
      <button
        onClick={() => {
          places?.screens.jump(WINDOW, { accountKey: ACCOUNT.key, place, catchUp: true });
        }}
        type="button"
      >
        jump
      </button>
      <Component windowId={WINDOW} />
    </>
  );
}

describe('jumping in a feed', () => {
  it('pages the feed to the home entry and puts it at the bottom', async () => {
    serveHomePages([
      ['110', '109'],
      ['108', '107'],
    ]);
    serveMarkers();
    const entries = fakeEntryView();
    render(
      <AppStateProvider initial={ACTIONS.reduce(appReducer, initialAppState())}>
        <ReadingPlacesProvider
          after={manualAfter().after}
          profiles={memoryStore()}
          store={memoryPlaces()}
          view={entries.view}
        >
          <Pane place="108" />
        </ReadingPlacesProvider>
      </AppStateProvider>,
    );
    await screen.findByText('109');

    fireEvent.click(screen.getByRole('button', { name: 'jump' }));
    // The newest loaded entry is past the place, so no catch-up comes first.

    // A feed marks its lines by key.
    await expect.poll(() => entries.scrolledTo).toStrictEqual(['post:108']);
  });
});
