/**
 * Tests for the media window of an encrypted Matrix image (WFE-395): the key
 * the line left when it opened the window decrypts the file, and a file that
 * does not verify is said so.
 */
import { render, screen } from '@testing-library/react';
import type { JSX } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';

import { MediaWindow } from './MediaWindow';
import { seal, tampered } from '../../matrix/encryptedMediaFixtures';
import { coreReducer, initialAppState } from '../../state/appState';
import { matrixMediaOpen } from '../../state/mediaWindow';
import { AppStateProvider, useAppState } from '../../state/StateContext';
import { serveMatrixMedia, stubObjectUrls } from '../../test/matrixMedia';
import { rememberOpened } from '../../views/encryptedMedia';
import { lineMedia, withSession } from '../../views/matrixMediaHarness';
import { activeWindow } from '../../windows/model';

/** The active window, as the shell draws it. */
function Active(): JSX.Element {
  return <MediaWindow windowId={activeWindow(useAppState().windows).id} />;
}

/** Shows the media window of {@link url} inside a session. */
function show(url: string): void {
  const open = matrixMediaOpen('k', { url, name: 'cat.png' });
  const initial = coreReducer(initialAppState(), { type: 'windows', action: open });
  render(<AppStateProvider initial={initial}>{withSession(<Active />)}</AppStateProvider>);
}

describe('the media window of an encrypted Matrix image', () => {
  beforeEach(() => {
    stubObjectUrls();
  });

  it('shows the decrypted file with the key the line left', async () => {
    const sealed = await seal('mxc://hs.example/win1', new Uint8Array([1, 2]));
    const requests = serveMatrixMedia({ bytes: sealed.ciphertext });
    rememberOpened(lineMedia('image', { url: sealed.file.url, file: sealed.file }));
    show(sealed.file.url);

    const image = await screen.findByRole('img', { name: 'media cat.png' });

    expect(image).toHaveAttribute('src', expect.stringContaining('blob:media-'));
    expect(requests).toStrictEqual(['/download/hs.example/win1']);
  });

  it('says the file could not be verified when its hash does not match', async () => {
    const sealed = tampered(await seal('mxc://hs.example/win2', new Uint8Array([1, 2])));
    serveMatrixMedia({ bytes: sealed.ciphertext });
    rememberOpened(lineMedia('image', { url: sealed.file.url, file: sealed.file }));
    show(sealed.file.url);

    const found = await screen.findByText('This file could not be verified');

    expect(found).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
});
