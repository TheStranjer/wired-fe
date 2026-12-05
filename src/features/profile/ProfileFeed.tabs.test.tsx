/**
 * Tests for the Posts & replies and Media tabs through the profile window:
 * each one's query, the reload on every switch and catching up with the tab's
 * own query.
 */
import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { windowKind } from './windowKind';
import {
  MEDIA,
  PINS,
  POSTS,
  REPLIES,
  press,
  serveNine,
  showNine,
  usual,
} from '../../test/profileFeed';

const { Component } = windowKind;

describe('the other profile tabs', () => {
  it.each([
    ['replies', REPLIES],
    ['media', MEDIA],
  ] as const)('%s sends its query, with no pins and no footer', async (tab, query) => {
    const asked = serveNine(usual);
    showNine(Component, { tab });

    await screen.findByText('plain post');

    expect(asked).toStrictEqual([query]);
    expect(screen.queryByRole('region', { name: 'Pinned' })).toBeNull();
  });

  it('reloads on each switch, and catches up with the tab’s own query', async () => {
    const asked = serveNine(usual);
    showNine(Component);
    await screen.findByText('plain post');

    press('to media');
    await vi.waitFor(() => {
      expect(asked).toStrictEqual([PINS, POSTS, MEDIA]);
    });
    await screen.findByText('plain post');

    expect(screen.getByRole('tab', { name: 'Media', selected: true })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Pinned' })).toBeNull();

    await vi.waitFor(() => {
      press('catch up');

      expect(asked.slice(3)).toContainEqual(MEDIA);
    });

    press('to posts');
    await screen.findByRole('region', { name: 'Pinned' });
    await vi.waitFor(() => {
      expect(asked.slice(-2)).toStrictEqual([PINS, POSTS]);
    });
  });
});
