/**
 * Tests for the file line of Matrix media: name and size, and a download
 * button that fetches the bytes with the token and hands the blob to the
 * browser through a link with the `download` attribute.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { MatrixLineMedia } from './MatrixLineMedia';
import { lineMedia, withSession } from './matrixMediaHarness';
import { AppStateProvider } from '../state/StateContext';
import { serveMatrixMedia, stubObjectUrls } from '../test/matrixMedia';

/** Stand in for the browser's download: the click does nothing, and the link clicked is kept. */
function stubLinkClick() {
  return vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
}

/** The file line, inside a session unless {@link signedIn} is off. */
function show(media: ReturnType<typeof lineMedia>, signedIn = true): void {
  const line = <MatrixLineMedia accountKey="k" media={media} />;
  render(<AppStateProvider>{signedIn ? withSession(line) : line}</AppStateProvider>);
}

describe('a file line', () => {
  beforeEach(() => {
    stubObjectUrls();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows the name and size with a download button, and fetches nothing yet', () => {
    const requests = serveMatrixMedia();
    show(lineMedia('file', { url: 'mxc://hs.example/doc1', name: 'notes.pdf', size: 1536 }));

    expect(screen.getByText('notes.pdf (1.5kB)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Download notes.pdf' })).toBeEnabled();
    expect(requests).toStrictEqual([]);
  });

  it('shows just the name when the size is unknown', () => {
    show(lineMedia('file', { name: 'notes.pdf', size: null }));

    expect(screen.getByText('notes.pdf')).toBeInTheDocument();
  });

  it('downloads the file as a blob link named after it', async () => {
    const requests = serveMatrixMedia();
    const click = stubLinkClick();
    show(lineMedia('file', { url: 'mxc://hs.example/doc2', name: 'notes.pdf' }));

    fireEvent.click(screen.getByRole('button', { name: 'Download notes.pdf' }));

    await waitFor(() => {
      expect(click).toHaveBeenCalledTimes(1);
    });

    expect(click.mock.contexts[0]).toHaveProperty('download', 'notes.pdf');
    expect(click.mock.contexts[0]).toHaveProperty('href', expect.stringContaining('blob:media-'));
    expect(requests).toStrictEqual(['/download/hs.example/doc2']);
    expect(screen.queryByText('[media unavailable]')).not.toBeInTheDocument();
  });

  it('says so when the file cannot be fetched, and sends no link', async () => {
    serveMatrixMedia({ status: 404 });
    const click = stubLinkClick();
    show(lineMedia('file', { url: 'mxc://hs.example/doc3', name: 'notes.pdf' }));

    fireEvent.click(screen.getByRole('button', { name: 'Download notes.pdf' }));

    const found = await screen.findByText('[media unavailable]');

    expect(found).toBeInTheDocument();
    expect(click).not.toHaveBeenCalled();
  });

  it('says so when there is no session to fetch with', async () => {
    const requests = serveMatrixMedia();
    show(lineMedia('file', { name: 'notes.pdf' }), false);

    fireEvent.click(screen.getByRole('button', { name: 'Download notes.pdf' }));

    const found = await screen.findByText('[media unavailable]');

    expect(found).toBeInTheDocument();
    expect(requests).toStrictEqual([]);
  });

  it('disables the button while the file comes', async () => {
    serveMatrixMedia();
    stubLinkClick();
    show(lineMedia('file', { url: 'mxc://hs.example/doc4', name: 'notes.pdf' }));
    const button = screen.getByRole('button', { name: 'Download notes.pdf' });

    fireEvent.click(button);

    expect(button).toBeDisabled();

    await waitFor(() => {
      expect(button).toBeEnabled();
    });
  });
});
