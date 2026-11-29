/**
 * Tests for the image line of Matrix media: a 320×240 thumbnail drawn at its
 * own proportions, a button that opens the media window (placed by the click),
 * the name fallback and the sensitive cover.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import type { JSX } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';

import { MatrixLineMedia } from './MatrixLineMedia';
import { lineMedia, withSession } from './matrixMediaHarness';
import { AppStateProvider, useAppState } from '../state/StateContext';
import { serveMatrixMedia, stubObjectUrls } from '../test/matrixMedia';

/** The windows the app state holds, one text line: kind, target and title of each. */
function Windows(): JSX.Element {
  const { windows } = useAppState().windows;
  const text = windows.map((win) => `${win.ref.kind}=${win.ref.target ?? ''} ${win.title}`);
  return <p>{`windows: ${text.join(' | ')}`}</p>;
}

/** The media inside the account `k`, next to a list of the windows. */
function show(media: ReturnType<typeof lineMedia>, sensitive = false): void {
  render(
    <AppStateProvider>
      {withSession(
        <>
          <MatrixLineMedia accountKey="k" media={media} sensitive={sensitive} />
          <Windows />
        </>,
      )}
    </AppStateProvider>,
  );
}

describe('an image line', () => {
  beforeEach(() => {
    stubObjectUrls();
  });

  it('draws the 320x240 scaled thumbnail at the image proportions', async () => {
    const requests = serveMatrixMedia();
    show(
      lineMedia('image', {
        url: 'mxc://hs.example/pic1',
        name: 'cat.png',
        width: 640,
        height: 240,
      }),
    );

    const image = await screen.findByRole('img', { name: 'cat.png' });

    expect(requests).toStrictEqual([
      '/thumbnail/hs.example/pic1?width=320&height=240&method=scale',
    ]);
    expect(image).toHaveAttribute('width', '320');
    expect(image).toHaveAttribute('height', '120');
  });

  it('opens the media window on a click', async () => {
    serveMatrixMedia();
    show(lineMedia('image', { url: 'mxc://hs.example/pic2', name: 'cat.png' }));
    await screen.findByRole('img');

    fireEvent.click(screen.getByRole('button', { name: 'Open cat.png at full size' }));

    expect(screen.getByText(/media=mxc:\/\/hs\.example\/pic2 media cat\.png/u)).toBeInTheDocument();
  });

  it('opens the media window on a middle click too', async () => {
    serveMatrixMedia();
    show(lineMedia('image', { url: 'mxc://hs.example/pic3', name: 'cat.png' }));
    await screen.findByRole('img');

    fireEvent(
      screen.getByRole('button', { name: 'Open cat.png at full size' }),
      new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 }),
    );

    expect(screen.getByText(/media=mxc:\/\/hs\.example\/pic3/u)).toBeInTheDocument();
  });

  it('leaves another auxiliary button alone', async () => {
    serveMatrixMedia();
    show(lineMedia('image', { url: 'mxc://hs.example/pic4', name: 'cat.png' }));
    await screen.findByRole('img');

    fireEvent(
      screen.getByRole('button', { name: 'Open cat.png at full size' }),
      new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 2 }),
    );

    expect(screen.queryByText(/media=mxc/u)).not.toBeInTheDocument();
  });

  it('calls an image with no name "image" and titles its window by its address', async () => {
    serveMatrixMedia();
    show(lineMedia('image', { url: 'mxc://hs.example/pic5', name: '' }));

    fireEvent.click(await screen.findByRole('button', { name: 'Open image at full size' }));

    expect(screen.getByText(/media mxc:\/\/hs\.example\/pic5/u)).toBeInTheDocument();
  });

  it('keeps a sensitive image behind the cover until it is opened', async () => {
    const requests = serveMatrixMedia();
    show(lineMedia('image', { url: 'mxc://hs.example/pic6', name: 'cat.png' }), true);

    expect(requests).toStrictEqual([]);

    fireEvent.click(screen.getByRole('button', { name: '[ SENSITIVE — show ]' }));

    const found = await screen.findByRole('img', { name: 'cat.png' });

    expect(found).toBeInTheDocument();
  });

  it('shows a placeholder inside the button when the thumbnail cannot be fetched', async () => {
    serveMatrixMedia({ status: 404 });
    show(lineMedia('image', { url: 'mxc://hs.example/pic7', name: 'cat.png' }));

    const found = await screen.findByText('[media unavailable]');

    expect(found).toBeInTheDocument();
  });
});
