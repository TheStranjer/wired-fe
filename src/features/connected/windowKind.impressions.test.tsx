/**
 * Tests for the connected window's learning (decision 28): a learning
 * account's posts are marked for the half-visible view and report what is
 * opened; any other account's are neither.
 */
import { act, fireEvent, render, screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { windowKind } from './windowKind';
import { getPreferences } from '../../api/endpoints/connectedPreferences';
import type { ConnectedConsent } from '../../api/schemas/connectedPreferences';
import { accountWindowOpen } from '../../state/accountWindow';
import { appReducer } from '../../state/reducer';
import { AppStateProvider } from '../../state/StateContext';
import { stateAfter } from '../../test/appSessions';
import { LAIN } from '../../test/bookmarkDesk';
import { status } from '../../test/fixtures';
import { consenting, reportOf, serveImpressions } from '../../test/impressions';
import { server } from '../../test/server';
import { windowId } from '../../windows/model';

const OPEN = accountWindowOpen('connected', LAIN, LAIN.key);

/** Show lain's Connected window at `consent` and wait for its one post. */
async function show(consent: ConnectedConsent) {
  server.use(
    http.get(`${LAIN.origin}/api/v1/wired/timelines/connected`, () =>
      HttpResponse.json([status('7')]),
    ),
  );
  const opened = appReducer(stateAfter(consenting(consent)), { type: 'windows', action: OPEN });
  const { Component } = windowKind;
  const view = render(
    <AppStateProvider initial={opened}>
      <Component windowId={windowId(OPEN.ref)} />
    </AppStateProvider>,
  );
  return { view, post: await screen.findByRole('article') };
}

/** Double-click `post` into its thread, close the window and wait out what it sent. */
async function openThenClose(post: HTMLElement, close: () => void): Promise<void> {
  fireEvent.doubleClick(post);
  close();
  await act(async () => {
    await getPreferences(LAIN);
  });
}

describe('the connected window of a learning account', () => {
  it('marks its posts and reports a thread opened from one', async () => {
    const sent = serveImpressions();
    const { view, post } = await show('learning');

    expect(post.closest('[data-entry-id]')).toHaveAttribute('data-entry-id', '7');

    await openThenClose(post, view.unmount);

    expect(sent).toStrictEqual([reportOf('7', 0, { opened_thread: true })]);
  });

  it('neither marks nor reports for an account that is not learning', async () => {
    const sent = serveImpressions();
    const { view, post } = await show('connected');

    expect(post.closest('[data-entry-id]')).toBeNull();

    await openThenClose(post, view.unmount);

    expect(sent).toStrictEqual([]);
  });
});
