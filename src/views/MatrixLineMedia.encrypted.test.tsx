/**
 * Tests for the media lines of encrypted attachments (WFE-395): an image shows
 * its decrypted thumbnail (or, with none, the decrypted file) with no server
 * thumbnail asked for and opens the media window with the key left behind; a
 * video plays and a file downloads decrypted; a file that does not verify
 * shows only that it could not be verified.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { openedSource } from './encryptedMedia';
import { MatrixLineMedia } from './MatrixLineMedia';
import { lineMedia, withSession } from './matrixMediaHarness';
import { seal, tampered } from '../matrix/encryptedMediaFixtures';
import { AppStateProvider } from '../state/StateContext';
import { serveMatrixMedia, stubObjectUrls } from '../test/matrixMedia';

const PLAIN = new Uint8Array([9, 8, 7]);

/** The media as the account `k` shows it. */
function show(media: ReturnType<typeof lineMedia>): void {
  render(
    <AppStateProvider>
      {withSession(<MatrixLineMedia accountKey="k" media={media} />)}
    </AppStateProvider>,
  );
}

describe('an encrypted image line', () => {
  let urls: ReturnType<typeof stubObjectUrls>;

  beforeEach(() => {
    urls = stubObjectUrls();
  });

  it('shows the decrypted thumbnail, fetched as a file, and leaves its key on a click', async () => {
    const thumb = await seal('mxc://hs.example/lt1', PLAIN);
    const full = await seal('mxc://hs.example/lf1', PLAIN);
    const requests = serveMatrixMedia({ bytes: thumb.ciphertext });
    show(
      lineMedia('image', {
        url: full.file.url,
        name: 'cat.png',
        mimetype: 'image/png',
        file: full.file,
        thumbnailUrl: thumb.file.url,
        thumbnailFile: thumb.file,
        thumbnailMimetype: 'image/jpeg',
      }),
    );

    await screen.findByRole('img', { name: 'cat.png' });
    fireEvent.click(screen.getByRole('button', { name: 'Open cat.png at full size' }));

    expect(requests).toStrictEqual(['/download/hs.example/lt1']);
    expect(urls.create.mock.calls[0]?.[0].type).toBe('image/jpeg');
    expect(openedSource(full.file.url)).toStrictEqual({ file: full.file, mimetype: 'image/png' });
  });

  it('shows the decrypted file when the image has no thumbnail', async () => {
    const full = await seal('mxc://hs.example/lf2', PLAIN);
    const requests = serveMatrixMedia({ bytes: full.ciphertext });
    show(lineMedia('image', { url: full.file.url, name: 'cat.png', file: full.file }));

    await screen.findByRole('img', { name: 'cat.png' });

    expect(requests).toStrictEqual(['/download/hs.example/lf2']);
  });

  it('says it could not be verified when the hash does not match', async () => {
    const full = tampered(await seal('mxc://hs.example/lf3', PLAIN));
    serveMatrixMedia({ bytes: full.ciphertext });
    show(lineMedia('image', { url: full.file.url, name: 'cat.png', file: full.file }));

    const found = await screen.findByText('This file could not be verified');

    expect(found).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
});

describe('an encrypted video line', () => {
  beforeEach(() => {
    stubObjectUrls();
  });

  it('shows the decrypted poster and plays the decrypted file', async () => {
    const poster = await seal('mxc://hs.example/vp1', PLAIN);
    const clip = await seal('mxc://hs.example/vc1', PLAIN);
    const urls = stubObjectUrls();
    const requests = serveMatrixMedia({ bytes: poster.ciphertext });
    show(
      lineMedia('video', {
        url: clip.file.url,
        name: 'clip.mp4',
        mimetype: 'video/mp4',
        file: clip.file,
        thumbnailUrl: poster.file.url,
        thumbnailFile: poster.file,
        thumbnailMimetype: null,
      }),
    );
    await screen.findByRole('img', { name: 'clip.mp4' });
    serveMatrixMedia({ bytes: clip.ciphertext });

    fireEvent.click(screen.getByRole('button', { name: 'Play clip.mp4' }));
    const player = await screen.findByLabelText('clip.mp4');

    expect(requests).toStrictEqual(['/download/hs.example/vp1']);
    expect(player.tagName).toBe('VIDEO');
    expect(urls.create.mock.calls.at(-1)?.[0].type).toBe('video/mp4');
  });

  it('says it could not be verified when the hash does not match', async () => {
    const clip = tampered(await seal('mxc://hs.example/vc2', PLAIN));
    serveMatrixMedia({ bytes: clip.ciphertext });
    show(lineMedia('video', { url: clip.file.url, name: 'clip.mp4', file: clip.file }));

    fireEvent.click(screen.getByRole('button', { name: 'Play clip.mp4' }));
    const found = await screen.findByText('This file could not be verified');

    expect(found).toBeInTheDocument();
    expect(screen.queryByLabelText('clip.mp4')).not.toBeInTheDocument();
  });
});

describe('an encrypted file line', () => {
  beforeEach(() => {
    stubObjectUrls();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('downloads the decrypted file', async () => {
    const doc = await seal('mxc://hs.example/fd1', PLAIN);
    const urls = stubObjectUrls();
    const requests = serveMatrixMedia({ bytes: doc.ciphertext });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    show(
      lineMedia('file', {
        url: doc.file.url,
        name: 'notes.pdf',
        mimetype: 'application/pdf',
        file: doc.file,
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Download notes.pdf' }));
    await waitFor(() => {
      expect(click).toHaveBeenCalledTimes(1);
    });

    expect(requests).toStrictEqual(['/download/hs.example/fd1']);
    expect(urls.create.mock.calls[0]?.[0].type).toBe('application/pdf');
    expect(click.mock.contexts[0]).toHaveProperty('download', 'notes.pdf');
  });

  it('saves nothing and says it could not be verified when the hash does not match', async () => {
    const doc = tampered(await seal('mxc://hs.example/fd2', PLAIN));
    serveMatrixMedia({ bytes: doc.ciphertext });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    show(lineMedia('file', { url: doc.file.url, name: 'notes.pdf', file: doc.file }));

    fireEvent.click(screen.getByRole('button', { name: 'Download notes.pdf' }));
    const found = await screen.findByText('This file could not be verified');

    expect(found).toBeInTheDocument();
    expect(click).not.toHaveBeenCalled();
  });
});
