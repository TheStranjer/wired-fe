/**
 * Tests for the link preview on a post card (decision 15): it shows under the
 * body unless attachments, a quote or a closed content warning stand in its
 * way, and its thumbnail follows the images switch.
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { PostCard } from './PostCard';
import type { PostCardProps } from './PostCard';
import { BASE_PROPS } from './postCardHarness';

const PREVIEW = {
  url: 'https://nxt.example/layer07',
  title: 'Layer 07',
  description: '',
  providerName: 'nxt',
  image: 'https://nxt.example/card.png',
};

const NAME = 'Link: Layer 07, nxt';

/** What keeps the preview off a card. */
const HIDDEN: readonly (readonly [string, Partial<PostCardProps>])[] = [
  ['no preview', { preview: null }],
  [
    'attachments',
    {
      media: [{ id: 'm1', type: 'image', url: null, previewUrl: null, description: null }],
    },
  ],
  [
    'a quote',
    {
      quote: {
        label: 'a4',
        author: { handle: 'bob', fullHandle: '@bob@m.example' },
        excerpt: 'quoted',
      },
    },
  ],
  ['a closed content warning', { spoilerText: 'spoilers' }],
];

/** Render a card that has a preview, changed by `overrides`. */
function renderWith(overrides: Partial<PostCardProps> = {}): void {
  render(<PostCard {...BASE_PROPS} preview={PREVIEW} {...overrides} />);
}

describe('PostCard link preview', () => {
  it('shows the preview with its thumbnail', () => {
    renderWith();

    const link = screen.getByRole('link', { name: NAME });

    expect(link.querySelector('img')).toHaveAttribute('src', PREVIEW.image);
  });

  it('leaves the thumbnail out when images are off', () => {
    renderWith({ showImages: false });

    expect(screen.getByRole('link', { name: NAME }).querySelector('img')).toBeNull();
  });

  it.each(HIDDEN)('hides the preview with %s', (_name, overrides) => {
    renderWith(overrides);

    expect(screen.queryByRole('link', { name: NAME })).toBeNull();
  });

  it('shows it once the content warning is revealed', () => {
    renderWith({ revealed: true, spoilerText: 'spoilers' });

    expect(screen.getByRole('link', { name: NAME })).toBeVisible();
  });
});
