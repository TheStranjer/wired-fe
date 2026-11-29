/**
 * Tests for inline images in a Matrix line's HTML: each `data-mxc` placeholder
 * the sanitizer leaves becomes a MatrixImage loaded with the account's token,
 * once even under strict mode, and again when the body changes.
 */
import { render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';

import { MatrixLineText } from './MatrixLineText';
import { withSession } from './matrixMediaHarness';
import { serveMatrixMedia, stubObjectUrls } from '../test/matrixMedia';

/** A line whose HTML is {@link html}. */
function lineOf(html: string): { readonly text: string; readonly unsafeHtml: string } {
  return { text: 'plain', unsafeHtml: html };
}

describe('MatrixLineText inline images', () => {
  beforeEach(() => {
    stubObjectUrls();
  });

  it('loads an mxc image through the authenticated thumbnail endpoint', async () => {
    const requests = serveMatrixMedia();
    render(
      withSession(
        <MatrixLineText
          line={lineOf(
            'hi <img src="mxc://hs.example/in1" alt="smile" width="64" height="48"> there',
          )}
        />,
      ),
    );

    const image = await screen.findByRole('img', { name: 'smile' });

    expect(image).toHaveAttribute('src', expect.stringContaining('blob:media-'));
    expect(image).toHaveAttribute('width', '64');
    expect(image).toHaveAttribute('height', '48');
    expect(requests).toStrictEqual(['/thumbnail/hs.example/in1?width=320&height=240&method=scale']);
    expect(document.querySelector('img[data-mxc]')).toBeNull();
  });

  it('keeps the words around the image', async () => {
    serveMatrixMedia();
    const { container } = render(
      withSession(
        <MatrixLineText line={lineOf('hi <img src="mxc://hs.example/in2" alt="x"> there')} />,
      ),
    );
    await screen.findByRole('img');

    expect(container).toHaveTextContent('hi there');
  });

  it('loads several images, each once, under strict mode', async () => {
    const requests = serveMatrixMedia();
    render(
      <StrictMode>
        {withSession(
          <MatrixLineText
            line={lineOf(
              '<img src="mxc://hs.example/in3" alt="one"><img src="mxc://hs.example/in4" alt="two">',
            )}
          />,
        )}
      </StrictMode>,
    );

    await screen.findByRole('img', { name: 'one' });
    await screen.findByRole('img', { name: 'two' });

    expect(screen.getAllByRole('img')).toHaveLength(2);
    expect(requests).toHaveLength(2);
  });

  it('draws the images of the new body when the body changes', async () => {
    serveMatrixMedia();
    const { rerender } = render(
      withSession(<MatrixLineText line={lineOf('<img src="mxc://hs.example/in5" alt="old">')} />),
    );
    await screen.findByRole('img', { name: 'old' });

    rerender(
      withSession(<MatrixLineText line={lineOf('<img src="mxc://hs.example/in6" alt="new">')} />),
    );

    const found = await screen.findByRole('img', { name: 'new' });

    expect(found).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: 'old' })).not.toBeInTheDocument();
  });

  it('shows a placeholder where an image cannot be fetched', async () => {
    serveMatrixMedia({ status: 404 });
    render(
      withSession(<MatrixLineText line={lineOf('<img src="mxc://hs.example/in7" alt="x">')} />),
    );

    const found = await screen.findByText('[media unavailable]');

    expect(found).toBeInTheDocument();
  });

  it('draws no image for one that is not mxc', () => {
    render(
      withSession(
        <MatrixLineText line={lineOf('<img src="https://evil.example/x.png" alt="x">')} />,
      ),
    );

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
});
