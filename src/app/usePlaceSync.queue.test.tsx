/**
 * Tests for the questions waiting between checks, and for a session that keeps
 * no reading places (decision 22).
 */
import { fireEvent, render, screen } from '@testing-library/react';
import type { JSX } from 'react';
import { describe, expect, it } from 'vitest';

import { usePlaceSync } from './usePlaceSync';
import { capabilitiesOn } from '../capabilities/testCapabilities';
import { initialAppState } from '../state/appState';
import { appReducer } from '../state/reducer';
import { bufferFor } from '../state/selectors';
import { AppStateProvider, useAppDispatch, useAppState } from '../state/StateContext';
import { signedInOn } from '../test/backendSessions';
import { OPEN_HOME } from '../test/placeSync';
import {
  ACCOUNT,
  manualAfter,
  memoryPlaces,
  memoryStore,
  serveMarkers,
} from '../test/readingPlace';
import { ReadingPlacesProvider } from '../views/ReadingPlaces';
import { STATUS_WINDOW_ID } from '../windows/model';

const ACTIONS = [...signedInOn(ACCOUNT, capabilitiesOn('wired', ['homeMarker'])), OPEN_HOME];

/** The question, a button asking as `/place` does, and what was printed. */
function Shell(): JSX.Element {
  const dispatch = useAppDispatch();
  const lines = bufferFor(useAppState(), STATUS_WINDOW_ID).lines;
  return (
    <>
      {usePlaceSync(false)}
      <button
        onClick={() => {
          const request = { kind: 'check', windowId: STATUS_WINDOW_ID } as const;
          dispatch({ type: 'placeRequest', request });
        }}
        type="button"
      >
        check
      </button>
      <output>{lines.map((line) => (line.kind === 'system' ? line.text : '')).join('|')}</output>
    </>
  );
}

/** Press the check button. */
function check(): void {
  fireEvent.click(screen.getByRole('button', { name: 'check' }));
}

describe(usePlaceSync, () => {
  it('keeps a question a later check has nothing new for', async () => {
    serveMarkers({ home: '30' });
    render(
      <AppStateProvider initial={ACTIONS.reduce(appReducer, initialAppState())}>
        <ReadingPlacesProvider
          after={manualAfter().after}
          profiles={memoryStore()}
          store={memoryPlaces()}
        >
          <Shell />
        </ReadingPlacesProvider>
      </AppStateProvider>,
    );
    check();
    await screen.findByRole('dialog');
    serveMarkers();

    check();

    const printed = await screen.findByText('Your reading place is up to date.');

    expect(printed).toBeVisible();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('does nothing where no places are kept', () => {
    const markers = serveMarkers({ home: '30' });
    render(
      <AppStateProvider initial={ACTIONS.reduce(appReducer, initialAppState())}>
        <Shell />
      </AppStateProvider>,
    );

    fireEvent.focus(window);
    check();

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(markers.reads).toStrictEqual([]);
  });
});
