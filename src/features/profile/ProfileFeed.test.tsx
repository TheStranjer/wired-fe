/**
 * Tests for the Posts tab through the profile window: the pins are asked first,
 * shown once in a marked footer below the posts, and left there by a failure,
 * a tab change or a catch-up.
 */
import { screen, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { windowKind } from './windowKind';
import { loadAction, statusesAction } from '../../state/pageActions';
import { gate } from '../../test/catchUp';
import { status } from '../../test/fixtures';
import {
  NINE_WINDOW,
  PINNED,
  PINS,
  PLAIN,
  POSTS,
  REPLIES,
  press,
  serveNine,
  showNine,
  usual,
} from '../../test/profileFeed';

const { Component } = windowKind;

/** The footer of pinned posts. */
function footer(): HTMLElement {
  return screen.getByRole('region', { name: 'Pinned' });
}

describe('the Posts tab', () => {
  it('asks for the pins, then the posts without replies, and shows a pin once', async () => {
    const asked = serveNine(usual);
    showNine(Component);

    await screen.findByText('plain post');

    expect(asked).toStrictEqual([PINS, POSTS]);
    expect(screen.getAllByText('pinned post')).toHaveLength(1);
    expect(within(footer()).getByText('pinned post')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Posts', selected: true })).toBeInTheDocument();
  });

  it('puts the marked pins in a footer below the posts', async () => {
    serveNine(usual);
    showNine(Component);

    await screen.findByText('plain post');

    expect(within(footer()).getByText('pinned')).toBeInTheDocument();
    expect(within(footer()).queryByText('plain post')).toBeNull();
    expect(screen.getByRole('log').lastElementChild).toBe(footer());
  });

  it('keeps the tab row and the pinned word in lines density', async () => {
    serveNine(usual);
    const overrides = { density: 'lines' } as const;
    showNine(Component, {
      extra: [{ type: 'windows', action: { type: 'setDisplay', id: NINE_WINDOW, overrides } }],
    });

    await screen.findByText('plain post');

    expect(screen.getByRole('tablist', { name: 'Profile tabs' })).toBeInTheDocument();
    expect(within(footer()).getByText('pinned')).toBeInTheDocument();
  });

  it('prints why the pins failed and still loads the posts', async () => {
    serveNine((query) =>
      query['pinned'] === 'true'
        ? HttpResponse.json({ error: 'boom' }, { status: 500 })
        : HttpResponse.json([PLAIN]),
    );
    showNine(Component);

    await screen.findByText('plain post');

    expect(screen.getByText('HTTP 500: boom')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Pinned' })).toBeNull();
  });

  it('drops pins still on the way when the tab changes', async () => {
    const held = gate();
    const asked = serveNine(async (query) => {
      if (query['pinned'] !== 'true') {
        return HttpResponse.json([PLAIN]);
      }
      await held.opened;
      return HttpResponse.json([PINNED]);
    });
    showNine(Component);
    await vi.waitFor(() => {
      expect(asked).toStrictEqual([PINS]);
    });

    press('to replies');
    await screen.findByText('plain post');
    held.open();

    expect(screen.queryByText('pinned post')).toBeNull();
    expect(asked).toStrictEqual([PINS, REPLIES]);
  });

  it('catches up above the footer, reading one page while only pins are shown', async () => {
    const asked = serveNine(() =>
      HttpResponse.json([status('3', { content: '<p>fresh news</p>' }), PINNED]),
    );
    // Start where the Posts tab stands once its pins and a first page holding
    // only the pinned post are in (the first test covers fetching those), so
    // the catch-up is the only request here and a failed one can be asked again.
    showNine(Component, {
      extra: [
        statusesAction(NINE_WINDOW, [PINNED], 'pinned'),
        statusesAction(NINE_WINDOW, [PINNED], 'newer'),
        loadAction(NINE_WINDOW, 'loaded', { exhausted: true, olderCursor: null }),
      ],
    });

    expect(screen.getByText('pinned post')).toBeInTheDocument();

    // A catch-up whose request fails prints why and leaves the window as it
    // was, so ask again until one is answered.
    await vi.waitFor(() => {
      press('catch up');

      expect(screen.getByText('fresh news')).toBeInTheDocument();
    });

    // With only the pins shown there is nothing to read from: the newest page.
    expect(asked[0]).toStrictEqual(POSTS);
    expect(screen.getByRole('log').lastElementChild).toBe(footer());
  });
});
