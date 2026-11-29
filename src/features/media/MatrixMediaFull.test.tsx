/**
 * Tests for the media window of a Matrix image (WFE-380): the full file is
 * fetched with the account's token and drawn fitted to the pane, with a
 * notice while it loads and when it cannot be shown. The window is the one the
 * line's click opens, rendered through MediaWindow's `mxc://` target.
 */
import { render, screen } from '@testing-library/react';
import type { JSX } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';

import { MediaWindow } from './MediaWindow';
import { coreReducer, initialAppState } from '../../state/appState';
import { matrixMediaOpen } from '../../state/mediaWindow';
import { AppStateProvider, useAppState } from '../../state/StateContext';
import { serveMatrixMedia, stubObjectUrls } from '../../test/matrixMedia';
import { withSession } from '../../views/matrixMediaHarness';
import { activeWindow } from '../../windows/model';

/** The state with the media window of {@link url} open and active. */
function stateFor(url: string) {
  const open = matrixMediaOpen('k', { url, name: 'cat.png' });
  return coreReducer(initialAppState(), { type: 'windows', action: open });
}

/** The active window, as the shell draws it. */
function Active(): JSX.Element {
  return <MediaWindow windowId={activeWindow(useAppState().windows).id} />;
}

/** Show the media window of {@link url}, inside a session unless {@link signedIn} is off. */
function show(url: string, signedIn = true): void {
  const body = <Active />;
  render(
    <AppStateProvider initial={stateFor(url)}>
      {signedIn ? withSession(body) : body}
    </AppStateProvider>,
  );
}

describe('the media window of a Matrix image', () => {
  beforeEach(() => {
    stubObjectUrls();
  });

  it('says loading… and then shows the full file named by the window title', async () => {
    const requests = serveMatrixMedia();
    show('mxc://hs.example/full1');

    expect(screen.getByText('loading…')).toBeInTheDocument();

    const image = await screen.findByRole('img', { name: 'media cat.png' });

    expect(image).toHaveAttribute('src', expect.stringContaining('blob:media-'));
    expect(image).toHaveAttribute('referrerpolicy', 'no-referrer');
    expect(requests).toStrictEqual(['/download/hs.example/full1']);
  });

  it('says it cannot show a file the homeserver refuses', async () => {
    serveMatrixMedia({ status: 404 });
    show('mxc://hs.example/full2');

    const found = await screen.findByText('[media unavailable]');

    expect(found).toBeInTheDocument();
  });

  it('says it cannot show the file without a session', () => {
    show('mxc://hs.example/full3', false);

    expect(screen.getByText('[media unavailable]')).toBeInTheDocument();
  });
});
