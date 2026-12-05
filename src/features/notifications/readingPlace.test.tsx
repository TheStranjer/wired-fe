/**
 * Tests for the notifications window's reading place (decision 22).
 */
import { render } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { windowKind } from './windowKind';
import { capabilitiesOn } from '../../capabilities/testCapabilities';
import { initialAppState } from '../../state/appState';
import { type AppAction, appReducer } from '../../state/reducer';
import { AppStateProvider } from '../../state/StateContext';
import { signedInOn } from '../../test/backendSessions';
import { notification } from '../../test/fixtures';
import { from } from '../../test/groupNotes';
import {
  ACCOUNT,
  ORIGIN,
  fakeEntryView,
  manualAfter,
  memoryPlaces,
  memoryStore,
  serveMarkers,
} from '../../test/readingPlace';
import { server } from '../../test/server';
import { ReadingPlacesProvider } from '../../views/ReadingPlaces';
import { type WindowRef, windowId } from '../../windows/model';

const NOTIFS: WindowRef = { kind: 'notifications', accountKey: ACCOUNT.key, target: null };

const OPENED: readonly AppAction[] = [
  ...signedInOn(ACCOUNT, capabilitiesOn('pleroma', ['notificationsMarker'])),
  { type: 'windows', action: { type: 'open', ref: NOTIFS, title: 'notifs' } },
];

describe('the notifications reading place', () => {
  it('restores the server marker, then advances from it', async () => {
    server.use(
      http.get(`${ORIGIN}/api/v1/notifications`, () =>
        HttpResponse.json([notification('12', null), notification('11', null)]),
      ),
    );
    serveMarkers({ notifications: '11' });
    const entries = fakeEntryView();
    entries.seen.bottom = '12';
    const timer = manualAfter();
    const store = memoryPlaces();
    const { Component } = windowKind;

    render(
      <AppStateProvider initial={OPENED.reduce(appReducer, initialAppState())}>
        <ReadingPlacesProvider
          after={timer.after}
          profiles={memoryStore()}
          store={store}
          view={entries.view}
        >
          <Component windowId={windowId(NOTIFS)} />
        </ReadingPlacesProvider>
      </AppStateProvider>,
    );

    await expect.poll(() => entries.scrolledTo).toStrictEqual(['11']);

    await vi.waitFor(() => {
      timer.run(1000);

      expect(store.get(ACCOUNT.key, 'notifications')).toBe('12');
    });
  });

  it('takes a group’s newest member as the place it shows', async () => {
    server.use(
      http.get(`${ORIGIN}/api/v1/notifications`, () => HttpResponse.json([from('c'), from('a')])),
    );
    serveMarkers();
    const timer = manualAfter();
    const store = memoryPlaces();
    const { Component } = windowKind;

    // jsdom lays nothing out, so the real entry view sees every marked entry.
    render(
      <AppStateProvider initial={OPENED.reduce(appReducer, initialAppState())}>
        <ReadingPlacesProvider after={timer.after} profiles={memoryStore()} store={store}>
          <Component windowId={windowId(NOTIFS)} />
        </ReadingPlacesProvider>
      </AppStateProvider>,
    );

    await vi.waitFor(() => {
      timer.run(1000);

      expect(store.get(ACCOUNT.key, 'notifications')).toBe('n-c');
    });
  });
});
