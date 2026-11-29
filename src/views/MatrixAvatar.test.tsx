/**
 * Tests for MatrixAvatar: the cropped 32x32 and 96x96 thumbnails, their text
 * alternative, nothing for a room with no picture, and the placeholder when
 * the picture cannot be fetched.
 */
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { MatrixAvatar } from './MatrixAvatar';
import { withSession } from './matrixMediaHarness';
import { serveMatrixMedia, stubObjectUrls } from '../test/matrixMedia';

describe(MatrixAvatar, () => {
  beforeEach(() => {
    stubObjectUrls();
  });

  it('asks for a 32x32 crop for a small avatar', async () => {
    const requests = serveMatrixMedia();
    render(withSession(<MatrixAvatar mxc="mxc://hs.example/avi1" name="Lain" size="small" />));

    const image = await screen.findByRole('img', { name: 'Avatar of Lain' });

    expect(requests).toStrictEqual(['/thumbnail/hs.example/avi1?width=32&height=32&method=crop']);
    expect(image).toHaveAttribute('width', '32');
    expect(image).toHaveAttribute('height', '32');
  });

  it('asks for a 96x96 crop for a large avatar', async () => {
    const requests = serveMatrixMedia();
    render(withSession(<MatrixAvatar mxc="mxc://hs.example/avi2" name="Wired" size="large" />));

    const image = await screen.findByRole('img', { name: 'Avatar of Wired' });

    expect(requests).toStrictEqual(['/thumbnail/hs.example/avi2?width=96&height=96&method=crop']);
    expect(image).toHaveAttribute('width', '96');
    expect(image).toHaveAttribute('height', '96');
  });

  it('draws nothing for a room or user with no picture', () => {
    const { container } = render(withSession(<MatrixAvatar mxc={null} name="Lain" size="small" />));

    expect(container).toBeEmptyDOMElement();
  });

  it('shows a placeholder when the picture cannot be fetched', async () => {
    serveMatrixMedia({ status: 404 });
    render(withSession(<MatrixAvatar mxc="mxc://hs.example/avi3" name="Lain" size="small" />));

    const found = await screen.findByText('[media unavailable]');

    expect(found).toBeInTheDocument();
  });
});
