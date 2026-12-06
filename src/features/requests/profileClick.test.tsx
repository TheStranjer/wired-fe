/**
 * Tests for the picture and name of a follow request opening the asker's
 * profile (WFE-481), placed as the click says.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { windowKind } from './windowKind';
import { requestsWindowOpen } from '../../state/requestsWindow';
import { AppStateProvider } from '../../state/StateContext';
import { LAIN, ORIGIN, requestSession, wireAccount } from '../../test/followRequests';
import { PLACEMENT_PROBE, PlacementProbe } from '../../test/placementProbe';
import { server } from '../../test/server';
import { PostActionsProvider } from '../../views/PostActionsContext';
import { windowId } from '../../windows/model';

const OPEN = requestsWindowOpen(LAIN, LAIN.key);
const WINDOW_ID = windowId(OPEN.ref);
const OPEN_BOB = 'Open profile of @bob';

/** Serve bob's request and render the requests window beside the placement probe. */
function renderWindow(): void {
  server.use(
    http.get(`${ORIGIN}/api/v1/follow_requests`, () =>
      HttpResponse.json([wireAccount('2', 'bob')]),
    ),
  );
  const { Component } = windowKind;
  render(
    <AppStateProvider initial={requestSession({ type: 'windows', action: OPEN })}>
      <PostActionsProvider actions={{ linesFor: () => ({}), run: () => undefined }}>
        <Component windowId={WINDOW_ID} />
        <PlacementProbe />
      </PostActionsProvider>
    </AppStateProvider>,
  );
}

describe('the asker in a follow request row', () => {
  it('names the picture and the name buttons by the handle', async () => {
    renderWindow();

    const picture = await screen.findByRole('button', { name: OPEN_BOB });

    expect(picture).toBeVisible();
    expect(screen.getByRole('button', { name: 'Open profile of Bob (@bob)' })).toBeVisible();
  });

  it('opens their profile from the picture', async () => {
    renderWindow();

    fireEvent.click(await screen.findByRole('img', { name: 'Avatar of @bob' }));

    expect(screen.getByRole('region', { name: PLACEMENT_PROBE })).toHaveTextContent(
      'panes: @bob | floats: -',
    );
  });

  it('opens their profile in a float from the name on Ctrl+click', async () => {
    renderWindow();

    fireEvent.click(await screen.findByText('Bob'), { ctrlKey: true });

    expect(screen.getByRole('region', { name: PLACEMENT_PROBE })).toHaveTextContent('floats: @bob');
  });
});
