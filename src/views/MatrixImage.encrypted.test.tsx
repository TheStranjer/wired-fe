/**
 * Tests for MatrixImage with an encrypted file (WFE-395): the ciphertext is
 * fetched (never a server thumbnail), checked and decrypted into a blob of the
 * real content type, cached by its address, and a file that does not verify
 * shows only that it could not be verified.
 */
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { MatrixImage } from './MatrixImage';
import { withSession } from './matrixMediaHarness';
import { seal, tampered } from '../matrix/encryptedMediaFixtures';
import { serveMatrixMedia, stubObjectUrls } from '../test/matrixMedia';

const PLAIN = new Uint8Array([1, 2, 3, 4]);
const THUMB = { w: 320, h: 240, method: 'scale' } as const;

describe('an encrypted MatrixImage', () => {
  let urls: ReturnType<typeof stubObjectUrls>;

  beforeEach(() => {
    urls = stubObjectUrls();
  });

  it('shows the decrypted file as a blob of its real content type', async () => {
    const sealed = await seal('mxc://hs.example/enc1', PLAIN);
    const requests = serveMatrixMedia({ bytes: sealed.ciphertext });
    const source = { file: sealed.file, mimetype: 'image/png' };
    render(
      withSession(
        <MatrixImage
          alt="a cat"
          height={20}
          mxc="mxc://hs.example/enc1"
          source={source}
          thumbnail={THUMB}
          width={30}
        />,
      ),
    );

    const image = await screen.findByRole('img', { name: 'a cat' });
    const blob = urls.create.mock.calls[0]?.[0];

    expect(image).toHaveAttribute('src', expect.stringContaining('blob:media-'));
    expect(requests).toStrictEqual(['/download/hs.example/enc1']);
    expect(blob?.type).toBe('image/png');
    expect(new Uint8Array((await blob?.arrayBuffer()) ?? new ArrayBuffer(0))).toStrictEqual(PLAIN);
  });

  it('makes a blob with no type when the sender gave no content type', async () => {
    const sealed = await seal('mxc://hs.example/enc2', PLAIN);
    serveMatrixMedia({ bytes: sealed.ciphertext });
    const source = { file: sealed.file, mimetype: null };
    render(
      withSession(
        <MatrixImage alt="x" height={1} mxc="mxc://hs.example/enc2" source={source} width={1} />,
      ),
    );

    await screen.findByRole('img');

    expect(urls.create.mock.calls[0]?.[0].type).toBe('');
  });

  it('fetches once for two images of one encrypted file', async () => {
    const sealed = await seal('mxc://hs.example/enc3', PLAIN);
    const requests = serveMatrixMedia({ bytes: sealed.ciphertext });
    const source = { file: sealed.file, mimetype: 'image/png' };
    render(
      withSession(
        <>
          <MatrixImage alt="one" height={1} mxc="mxc://hs.example/enc3" source={source} width={1} />
          <MatrixImage alt="two" height={1} mxc="mxc://hs.example/enc3" source={source} width={1} />
        </>,
      ),
    );

    await screen.findByRole('img', { name: 'one' });
    await screen.findByRole('img', { name: 'two' });

    expect(requests).toStrictEqual(['/download/hs.example/enc3']);
  });

  it('shows only that the file could not be verified when its hash does not match', async () => {
    const sealed = tampered(await seal('mxc://hs.example/enc4', PLAIN));
    serveMatrixMedia({ bytes: sealed.ciphertext });
    const source = { file: sealed.file, mimetype: 'image/png' };
    render(
      withSession(
        <MatrixImage alt="x" height={1} mxc="mxc://hs.example/enc4" source={source} width={1} />,
      ),
    );

    const found = await screen.findByText('This file could not be verified');

    expect(found).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(urls.create).not.toHaveBeenCalled();
  });

  it('says the media is unavailable when the homeserver refuses the ciphertext', async () => {
    const sealed = await seal('mxc://hs.example/enc5', PLAIN);
    serveMatrixMedia({ status: 404 });
    const source = { file: sealed.file, mimetype: 'image/png' };
    render(
      withSession(
        <MatrixImage alt="x" height={1} mxc="mxc://hs.example/enc5" source={source} width={1} />,
      ),
    );

    const found = await screen.findByText('[media unavailable]');

    expect(found).toBeInTheDocument();
  });
});
