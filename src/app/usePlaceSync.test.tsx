/**
 * Tests for the reading place read elsewhere (decision 22): the question on
 * coming back, its answers, and what `/place` asks for.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import type { JSX } from 'react';
import { describe, expect, it } from 'vitest';

import { usePlaceSync } from './usePlaceSync';
import { capabilitiesOn } from '../capabilities/testCapabilities';
import { initialAppState } from '../state/appState';
import type { PlaceRequest } from '../state/placeRequest';
import { type AppAction, appReducer } from '../state/reducer';
import { bufferFor, focusedPane } from '../state/selectors';
import { AppStateProvider, useAppDispatch, useAppState } from '../state/StateContext';
import { accountOn, signedInOn } from '../test/backendSessions';
import { status } from '../test/fixtures';
import { HOME_ID, OPEN_HOME } from '../test/placeSync';
import {
  ACCOUNT,
  ORIGIN,
  manualAfter,
  memoryPlaces,
  memoryStore,
  serveMarkers,
} from '../test/readingPlace';
import { server } from '../test/server';
import { ReadingPlacesProvider } from '../views/ReadingPlaces';
import { STATUS_WINDOW_ID } from '../windows/model';

const FLAGS = capabilitiesOn('wired', ['homeMarker']);
const OTHER = accountOn(ORIGIN, 'alice');
const ONE: readonly AppAction[] = [...signedInOn(ACCOUNT, FLAGS), OPEN_HOME];
const TWO: readonly AppAction[] = [
  { type: 'accounts', accounts: [ACCOUNT, OTHER], activeKey: ACCOUNT.key },
  { type: 'profile', profile: { origin: ORIGIN, title: 'Test', capabilities: FLAGS } },
  {
    type: 'windows',
    action: {
      type: 'open',
      ref: { kind: 'home', accountKey: OTHER.key, target: null },
      title: 'home/alice',
    },
  },
  OPEN_HOME,
];
const SPLIT: AppAction = {
  type: 'layout',
  action: { type: 'split', dir: 'row', windowId: STATUS_WINDOW_ID },
};
const NAMED = /Go to @lain@wired\.example's post from \d\d:\d\d in Home · @lain\?/u;
const NEWER = 'You read further on another device. Go to a newer post in Home · @lain?';
const CHECK: PlaceRequest = { kind: 'check', windowId: STATUS_WINDOW_ID };
const GO: PlaceRequest = { kind: 'go', windowId: STATUS_WINDOW_ID, accountKey: ACCOUNT.key };

/** Serve every post, or fail with `code`. */
function serveStatus(code = 200): void {
  server.use(
    http.get(`${ORIGIN}/api/v1/statuses/:id`, ({ params }) =>
      HttpResponse.json(status(String(params['id'])), { status: code }),
    ),
  );
}

/** The shell's part: the question, buttons asking as `/place` does, and what happened. */
function Shell({ busy }: { readonly busy: boolean }): JSX.Element {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const lines = bufferFor(state, STATUS_WINDOW_ID).lines.map((line) =>
    line.kind === 'system' ? line.text : '',
  );
  return (
    <>
      {usePlaceSync(busy)}
      {[CHECK, GO].map((request) => (
        <button
          key={request.kind}
          onClick={() => {
            dispatch({ type: 'placeRequest', request: { ...request } });
          }}
          type="button"
        >
          {request.kind}
        </button>
      ))}
      <output aria-label="printed">{lines.join('|')}</output>
      <output aria-label="focused">{focusedPane(state)?.windowId}</output>
    </>
  );
}

/** Show the shell signed in after `actions`. */
function show(actions = ONE, busy = false) {
  const store = memoryPlaces();
  render(
    <AppStateProvider initial={actions.reduce(appReducer, initialAppState())}>
      <ReadingPlacesProvider after={manualAfter().after} profiles={memoryStore()} store={store}>
        <Shell busy={busy} />
      </ReadingPlacesProvider>
    </AppStateProvider>,
  );
  return store;
}

/** Press the button called `name`. */
function press(name: string): void {
  fireEvent.click(screen.getByRole('button', { name }));
}

/** What the status window holds. */
function printed(): HTMLElement {
  return screen.getByRole('status', { name: 'printed' });
}

describe('the question on coming back', () => {
  it('names the post, with Go there focused', async () => {
    serveMarkers({ home: '30' });
    serveStatus();
    show();

    fireEvent.focus(window);

    const dialog = await screen.findByRole('dialog', { name: 'Read further elsewhere' });

    expect(dialog).toHaveTextContent(NAMED);
    expect(screen.getByRole('button', { name: 'Go there' })).toHaveFocus();
  });

  it('speaks of a newer post when it cannot be fetched', async () => {
    serveMarkers({ home: '30' });
    serveStatus(404);
    show();

    press('check');

    const dialog = await screen.findByRole('dialog');

    expect(dialog).toHaveTextContent(NEWER);
  });

  it('takes Escape as Stay, and does not ask about that marker again', async () => {
    serveMarkers({ home: '30' });
    serveStatus();
    const store = show();
    press('check');

    fireEvent.keyDown(await screen.findByRole('dialog'), { key: 'Escape' });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(store.dismissed(ACCOUNT.key)).toBe(1);

    press('check');

    await expect.poll(() => printed().textContent).toContain('Your reading place is up to date.');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('asks about one account at a time, the focused one first', async () => {
    serveMarkers({ home: '30' });
    serveStatus();
    show(TWO);
    press('check');

    const dialog = await screen.findByRole('dialog');

    expect(dialog).toHaveTextContent('@lain?');

    press('Stay here');

    expect(screen.getByRole('dialog')).toHaveTextContent('@alice?');

    press('Stay here');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('goes there', async () => {
    serveMarkers({ home: '30' });
    serveStatus();
    const store = show([...signedInOn(ACCOUNT, FLAGS), OPEN_HOME, SPLIT]);
    press('check');
    await screen.findByRole('dialog');

    press('Go there');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'focused' })).toHaveTextContent(HOME_ID);
    expect(store.get(ACCOUNT.key, 'home')).toBe('30');
  });

  it('keeps an account’s turn when checked again', async () => {
    serveMarkers({ home: '30' });
    serveStatus();
    show(TWO);
    press('check');
    await screen.findByRole('dialog');
    serveStatus(404);

    press('check');

    await expect.poll(() => screen.getByRole('dialog').textContent).toContain(NEWER);
  });

  it('waits while another box holds the keyboard', async () => {
    const markers = serveMarkers({ home: '30' });
    serveStatus();
    show(ONE, true);

    press('check');

    await expect.poll(() => markers.reads).toHaveLength(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('what /place asks for', () => {
  it('says when the markers cannot be read', async () => {
    serveMarkers({ failReads: [500, 500] });
    show();

    press('check');

    await expect
      .poll(() => printed().textContent)
      .toBe('Could not read your reading place from the server.');

    press('go');

    await expect
      .poll(() => printed().textContent)
      .toBe(
        'Could not read your reading place from the server.|Could not read your reading place from the server.',
      );
  });

  it('says when there is no place to go to', async () => {
    serveMarkers();
    show();

    press('go');

    await expect.poll(() => printed().textContent).toBe('No reading place is saved for @lain yet.');
  });

  it('goes straight there, dropping the question about that account', async () => {
    serveMarkers({ home: '30' });
    serveStatus();
    const store = show();
    press('check');
    await screen.findByRole('dialog');

    press('go');

    await expect.poll(() => screen.queryByRole('dialog')).toBeNull();
    expect(store.get(ACCOUNT.key, 'home')).toBe('30');
  });
});
