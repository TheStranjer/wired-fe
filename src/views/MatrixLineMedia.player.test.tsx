/**
 * Tests for the video and audio lines of Matrix media: a poster and a play
 * button first, nothing fetched or playing until the click, and then the
 * browser's player over the authenticated file, still without autoplay.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { MatrixLineMedia } from './MatrixLineMedia';
import { lineMedia, withSession } from './matrixMediaHarness';
import { AppStateProvider } from '../state/StateContext';
import { serveMatrixMedia, stubObjectUrls } from '../test/matrixMedia';

/** The media as the account `k` shows it. */
function show(media: ReturnType<typeof lineMedia>, sensitive = false): void {
  render(
    <AppStateProvider>
      {withSession(<MatrixLineMedia accountKey="k" media={media} sensitive={sensitive} />)}
    </AppStateProvider>,
  );
}

describe('a video line', () => {
  beforeEach(() => {
    stubObjectUrls();
  });

  it('shows the sender poster and a play button, and fetches only the poster', async () => {
    const requests = serveMatrixMedia();
    show(
      lineMedia('video', {
        url: 'mxc://hs.example/clip1',
        name: 'clip.mp4',
        thumbnailUrl: 'mxc://hs.example/poster1',
        width: 1280,
        height: 720,
      }),
    );

    const poster = await screen.findByRole('img', { name: 'clip.mp4' });

    expect(poster).toHaveAttribute('width', '320');
    expect(poster).toHaveAttribute('height', '180');
    expect(screen.getByRole('button', { name: 'Play clip.mp4' })).toBeInTheDocument();
    expect(requests).toStrictEqual([
      '/thumbnail/hs.example/poster1?width=320&height=240&method=scale',
    ]);
  });

  it('has just the play button when the sender uploaded no poster', () => {
    const requests = serveMatrixMedia();
    show(lineMedia('video', { url: 'mxc://hs.example/clip2', name: 'clip.mp4' }));

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(requests).toStrictEqual([]);
  });

  it('fetches the file on play and shows a player that does not autoplay', async () => {
    const requests = serveMatrixMedia();
    show(lineMedia('video', { url: 'mxc://hs.example/clip3', name: 'clip.mp4' }));

    fireEvent.click(screen.getByRole('button', { name: 'Play clip.mp4' }));
    const player = await screen.findByLabelText('clip.mp4');

    expect(player.tagName).toBe('VIDEO');
    expect(player).toHaveAttribute('controls');
    expect(player).not.toHaveAttribute('autoplay');
    expect(player).toHaveAttribute('src', expect.stringContaining('blob:media-'));
    expect(requests).toStrictEqual(['/download/hs.example/clip3']);
  });

  it('says so when the file cannot be fetched', async () => {
    serveMatrixMedia({ status: 404 });
    show(lineMedia('video', { url: 'mxc://hs.example/clip4', name: 'clip.mp4' }));

    fireEvent.click(screen.getByRole('button', { name: 'Play clip.mp4' }));

    const found = await screen.findByText('[media unavailable]');

    expect(found).toBeInTheDocument();
  });

  it('says loading while the file comes', async () => {
    serveMatrixMedia();
    show(lineMedia('video', { url: 'mxc://hs.example/clip5', name: 'clip.mp4' }));

    fireEvent.click(screen.getByRole('button', { name: 'Play clip.mp4' }));

    expect(screen.getByText('[loading…]')).toBeInTheDocument();

    await screen.findByLabelText('clip.mp4');
  });

  it('keeps a sensitive video behind the cover', () => {
    show(lineMedia('video', { name: 'clip.mp4' }), true);

    expect(screen.getByRole('button', { name: '[ SENSITIVE — show ]' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Play clip.mp4' })).not.toBeInTheDocument();
  });
});

describe('an audio line', () => {
  beforeEach(() => {
    stubObjectUrls();
  });

  it('plays through an audio element without autoplay, and has no poster', async () => {
    serveMatrixMedia();
    show(
      lineMedia('audio', {
        url: 'mxc://hs.example/song1',
        name: 'song.ogg',
        thumbnailUrl: null,
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Play song.ogg' }));
    const player = await screen.findByLabelText('song.ogg');

    expect(player.tagName).toBe('AUDIO');
    expect(player).not.toHaveAttribute('autoplay');
  });
});
