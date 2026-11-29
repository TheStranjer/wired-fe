/**
 * Tests for MatrixImage: authenticated loading into an object URL, one fetch
 * per file and size, the placeholders while it loads and when it fails, the
 * sensitive cover, and letting go of the URL when the image goes away.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { MatrixImage } from './MatrixImage';
import { withSession } from './matrixMediaHarness';
import { gate, serveMatrixMedia, stubObjectUrls } from '../test/matrixMedia';

const THUMB = { w: 320, h: 240, method: 'scale' } as const;

describe(MatrixImage, () => {
  beforeEach(() => {
    stubObjectUrls();
  });

  it('shows the fetched image from an object URL, at its size', async () => {
    serveMatrixMedia();
    render(
      withSession(<MatrixImage alt="a cat" height={20} mxc="mxc://hs.example/ready" width={30} />),
    );

    const image = await screen.findByRole('img', { name: 'a cat' });

    expect(image).toHaveAttribute('src', expect.stringContaining('blob:media-'));
    expect(image).toHaveAttribute('width', '30');
    expect(image).toHaveAttribute('height', '20');
    expect(image).toHaveAttribute('referrerpolicy', 'no-referrer');
  });

  it('asks for the full file with its token when no thumbnail is wanted', async () => {
    const requests = serveMatrixMedia();
    render(withSession(<MatrixImage alt="x" height={1} mxc="mxc://hs.example/full" width={1} />));
    await screen.findByRole('img');

    expect(requests).toStrictEqual(['/download/hs.example/full']);
  });

  it('asks for the thumbnail of the size and method given', async () => {
    const requests = serveMatrixMedia();
    render(
      withSession(
        <MatrixImage alt="x" height={1} mxc="mxc://hs.example/thumb" thumbnail={THUMB} width={1} />,
      ),
    );
    await screen.findByRole('img');

    expect(requests).toStrictEqual([
      '/thumbnail/hs.example/thumb?width=320&height=240&method=scale',
    ]);
  });

  it('fetches once for two images of one file and size, and again for another size', async () => {
    const requests = serveMatrixMedia();
    render(
      withSession(
        <>
          <MatrixImage
            alt="one"
            height={1}
            mxc="mxc://hs.example/twice"
            thumbnail={THUMB}
            width={1}
          />
          <MatrixImage
            alt="two"
            height={1}
            mxc="mxc://hs.example/twice"
            thumbnail={THUMB}
            width={1}
          />
          <MatrixImage alt="big" height={1} mxc="mxc://hs.example/twice" width={1} />
        </>,
      ),
    );
    const [one, two, big] = await Promise.all([
      screen.findByRole('img', { name: 'one' }),
      screen.findByRole('img', { name: 'two' }),
      screen.findByRole('img', { name: 'big' }),
    ]);

    expect(requests).toHaveLength(2);
    expect(one.getAttribute('src')).toBe(two.getAttribute('src'));
    expect(big.getAttribute('src')).not.toBe(one.getAttribute('src'));
  });

  it('says loading until the file arrives', async () => {
    const hold = gate();
    serveMatrixMedia({ gate: hold.opens });
    render(withSession(<MatrixImage alt="x" height={1} mxc="mxc://hs.example/slow" width={1} />));

    expect(screen.getByText('[loading…]')).toBeInTheDocument();

    hold.open();
    await screen.findByRole('img');

    expect(screen.queryByText('[loading…]')).not.toBeInTheDocument();
  });

  it('shows a placeholder when the fetch fails', async () => {
    serveMatrixMedia({ status: 404 });
    render(withSession(<MatrixImage alt="x" height={1} mxc="mxc://hs.example/gone" width={1} />));

    const found = await screen.findByText('[media unavailable]');

    expect(found).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('shows a placeholder for an address that is not mxc, without asking anyone', async () => {
    const requests = serveMatrixMedia();
    render(withSession(<MatrixImage alt="x" height={1} mxc="https://evil.example/a" width={1} />));

    const found = await screen.findByText('[media unavailable]');

    expect(found).toBeInTheDocument();
    expect(requests).toStrictEqual([]);
  });

  it('shows a placeholder when there is no session', () => {
    const requests = serveMatrixMedia();
    render(<MatrixImage alt="x" height={1} mxc="mxc://hs.example/nosession" width={1} />);

    expect(screen.getByText('[media unavailable]')).toBeInTheDocument();
    expect(requests).toStrictEqual([]);
  });

  it('keeps a sensitive image behind the cover, unfetched, until it is opened', async () => {
    const requests = serveMatrixMedia();
    render(
      withSession(
        <MatrixImage alt="x" height={1} mxc="mxc://hs.example/nsfw" sensitive width={1} />,
      ),
    );

    expect(requests).toStrictEqual([]);

    fireEvent.click(screen.getByRole('button', { name: '[ SENSITIVE — show ]' }));

    const found = await screen.findByRole('img');

    expect(found).toBeInTheDocument();
    expect(requests).toHaveLength(1);
  });

  it('lets go of its claim when it goes away before the file arrives', async () => {
    const hold = gate();
    const requests = serveMatrixMedia({ gate: hold.opens });
    const { unmount } = render(
      withSession(<MatrixImage alt="x" height={1} mxc="mxc://hs.example/early" width={1} />),
    );
    unmount();
    hold.open();

    render(withSession(<MatrixImage alt="x" height={1} mxc="mxc://hs.example/early" width={1} />));

    const found = await screen.findByRole('img');

    expect(found).toBeInTheDocument();
    expect(requests).toHaveLength(1);
  });

  it('ignores a failure that arrives after it went away', async () => {
    const hold = gate();
    const requests = serveMatrixMedia({ gate: hold.opens, status: 404 });
    const { unmount } = render(
      withSession(<MatrixImage alt="x" height={1} mxc="mxc://hs.example/early404" width={1} />),
    );
    unmount();
    hold.open();

    render(
      withSession(<MatrixImage alt="x" height={1} mxc="mxc://hs.example/early404" width={1} />),
    );

    const found = await screen.findByText('[media unavailable]');

    expect(found).toBeInTheDocument();
    expect(requests).toHaveLength(1);
  });
});
