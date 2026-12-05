/**
 * Tests for the engagement window: the definition, its tabs (Reactions only
 * with the capability), rows, and a click opening the profile. Loading is in
 * windowKind.load.test.tsx.
 */
import { fireEvent, screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { ALICE, BOB, opened, ORIGIN, show, STATUS } from './engagementHarness';
import { windowKind } from './windowKind';
import { MASTODON_CAPABILITIES } from '../../capabilities/testCapabilities';
import { runKindPost } from '../../test/kindPost';
import { server } from '../../test/server';
import { activeWindow } from '../../windows/model';

/** Answer {@link url} with {@link body}. */
function serve(url: string, body: object, statusCode = 200): void {
  server.use(http.get(url, () => HttpResponse.json(body, { status: statusCode })));
}

/** The tabs on screen, by their words. */
function tabNames(): readonly (string | null)[] {
  return screen.getAllByRole('tab').map((tab) => tab.textContent);
}

describe('the engagement window kind', () => {
  it('is the definition for the engagement kind, titled and posting as its account', async () => {
    const state = opened('favourites');
    const win = activeWindow(state.windows);

    const run = await runKindPost(windowKind, { state, win, origin: ORIGIN }, 'sup');

    expect(windowKind.kind).toBe('engagement');
    expect(windowKind.topic(win, state)).toBe('who · [a3]');
    expect(run.result).toBeNull();
  });

  it('offers all three tabs where the backend has reactions', async () => {
    serve(`${STATUS}/favourited_by`, [ALICE]);
    show(opened('favourites'));

    await screen.findByRole('button', { name: /Alice/u });

    expect(tabNames()).toStrictEqual(['Favourites', 'Boosts', 'Reactions']);
    expect(screen.getByRole('tab', { name: 'Favourites' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('tabpanel', { name: 'Favourites' })).toBeInTheDocument();
    expect(screen.getByRole('log', { name: 'who · [a3]' })).toBeInTheDocument();
  });

  it('hides the Reactions tab without the capability', async () => {
    serve(`${STATUS}/reblogged_by`, [ALICE]);
    show(opened('boosts', MASTODON_CAPABILITIES));

    await screen.findByRole('button', { name: /Alice/u });

    expect(tabNames()).toStrictEqual(['Favourites', 'Boosts']);
  });

  it('shows rows and opens a profile on a click', async () => {
    serve(`${STATUS}/favourited_by`, [ALICE]);
    show(opened('favourites'));

    const row = await screen.findByRole('button', { name: /Alice/u });

    expect(row).toHaveTextContent('Alice@alice@wired.example');
    expect(screen.getByRole('img', { name: /@alice@wired\.example/u })).toBeInTheDocument();

    fireEvent.click(row);

    expect(screen.getByRole('status')).toHaveTextContent('@alice');
  });

  it('moves to another list from its tab, and stays put on its own', async () => {
    serve(`${STATUS}/favourited_by`, [ALICE]);
    serve(`${STATUS}/reblogged_by`, [BOB]);
    show(opened('favourites'));
    await screen.findByRole('button', { name: /Alice/u });

    fireEvent.click(screen.getByRole('tab', { name: 'Favourites' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Boosts' }));

    await screen.findByRole('button', { name: /Bob/u });

    expect(screen.queryByRole('button', { name: /Alice/u })).toBeNull();
    expect(screen.getByRole('tab', { name: 'Boosts' })).toHaveAttribute('aria-selected', 'true');
  });
});
