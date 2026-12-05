/**
 * Tests for the link preview: its words, its one link and that link's name,
 * the decorative thumbnail and when it stays out, and remote text staying text.
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { LinkCard } from './LinkCard';
import type { LinkCardProps } from './LinkCard';

const PROPS: LinkCardProps = {
  url: 'https://nxt.example/layer07',
  title: 'Layer 07: Society',
  description: 'Notes from the Wired.',
  providerName: 'nxt',
  image: 'https://nxt.example/card.png',
  showImage: true,
};

/** The thumbnail; it is decorative, so no role or name finds it. */
function thumbnail(): HTMLImageElement | null {
  return screen.getByRole('link').querySelector('img');
}

describe(LinkCard, () => {
  it('shows the provider, title and description', () => {
    render(<LinkCard {...PROPS} />);

    expect(screen.getByText('nxt')).toBeVisible();
    expect(screen.getByText('Layer 07: Society')).toBeVisible();
    expect(screen.getByText('Notes from the Wired.')).toBeVisible();
  });

  it('is one named link that opens the page in a new tab', () => {
    render(<LinkCard {...PROPS} />);

    const link = screen.getByRole('link', { name: 'Link: Layer 07: Society, nxt' });

    expect(link).toHaveAttribute('href', PROPS.url);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('draws a decorative, referrer-free thumbnail', () => {
    render(<LinkCard {...PROPS} />);

    expect(thumbnail()).toHaveAttribute('src', PROPS.image);
    expect(thumbnail()).toHaveAttribute('alt', '');
    expect(thumbnail()).toHaveAttribute('referrerpolicy', 'no-referrer');
  });

  it.each([
    ['images are off', { showImage: false }],
    ['the page has none', { image: null }],
  ])('draws no thumbnail when %s', (_name, change) => {
    render(<LinkCard {...PROPS} {...change} />);

    expect(thumbnail()).toBeNull();
  });

  it('prints remote markup as text, and leaves an empty description out', () => {
    render(<LinkCard {...PROPS} description="" title="<b>bold</b>" />);

    expect(screen.getByText('<b>bold</b>')).toBeVisible();
    expect(screen.queryByText(PROPS.description)).toBeNull();
  });
});
