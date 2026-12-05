/**
 * Tests for the filters window's list: what a row says, removing only after
 * asking, the filter cache after a change, and failures.
 */
import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { windowKind } from './windowKind';
import { FILTER_ACCOUNT, filterV1 } from '../../test/filterDesk';
import { refuseFilters, serveFilters } from '../../test/filterServer';
import { drawFilters, FILTERS_OPENED, press, showFilters } from '../../test/filtersView';
import { runKindPost } from '../../test/kindPost';
import { activeWindow } from '../../windows/model';

const { origin } = FILTER_ACCOUNT;
const { Component } = windowKind;

const FULL = filterV1('spoilers', {
  context: ['home', 'notifications', 'public', 'thread', 'account'],
  whole_word: true,
  irreversible: true,
  expires_at: '2026-12-08T09:00:00.000Z',
});
const OLD = filterV1('old', { expires_at: '2026-12-01T09:00:00.000Z' });
const PLAIN = filterV1('plain');

describe('the filters window kind', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-05T09:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('is titled by its window and posts as its account', async () => {
    const win = activeWindow(FILTERS_OPENED.windows);
    const target = { state: FILTERS_OPENED, win, origin };

    const run = await runKindPost(windowKind, target, 'sup');

    expect(windowKind.topic(win, FILTERS_OPENED)).toBe('filters · @lain@wired.example');
    expect(run.result).toBeNull();
  });

  it('says what each filter does, numbered', async () => {
    await showFilters(Component, [FULL, OLD, PLAIN]);

    const rows = screen.getAllByRole('listitem').map((row) => row.querySelector('p')?.textContent);

    expect(rows).toStrictEqual([
      '1. spoilers · home, notifications, public, threads, profiles · whole word · drop · expires in 3d',
      '2. old · home · expired',
      '3. plain · home',
    ]);
  });

  it('says there are no filters', async () => {
    serveFilters(origin, []);
    drawFilters(Component);

    const empty = await screen.findByText('No filters.');

    expect(empty).toBeInTheDocument();
  });

  it('prints a list that cannot be read', async () => {
    refuseFilters(origin, 'get', 'down');
    drawFilters(Component);

    const failure = await screen.findByText(/down/u);

    expect(failure).toBeInTheDocument();
  });

  it('asks nothing for a window that is gone', () => {
    drawFilters(Component, 'gone');

    expect(screen.getByRole('list', { name: 'filters' })).toBeEmptyDOMElement();
  });

  it('asks before removing, then refreshes the cache', async () => {
    const instance = await showFilters(Component, [PLAIN]);
    press('Remove filter “plain”');
    press('Cancel');

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(instance.calls).toStrictEqual([]);

    press('Remove filter “plain”');
    press('Remove');
    const empty = await screen.findByText('No filters.');

    expect(empty).toBeInTheDocument();
    expect(instance.calls).toMatchObject([{ method: 'DELETE', id: 'plain' }]);
    expect(screen.getByRole('status', { name: 'cache' })).toBeEmptyDOMElement();
  });

  it('prints a refused removal', async () => {
    await showFilters(Component, [PLAIN]);
    refuseFilters(origin, 'delete', 'gone');
    press('Remove filter “plain”');
    press('Remove');

    const failure = await screen.findByText(/gone/u);

    expect(failure).toBeInTheDocument();
  });

  it('warns when the list cannot be reloaded after a change', async () => {
    await showFilters(Component, [PLAIN]);
    refuseFilters(origin, 'get', 'down');
    press('Remove filter “plain”');
    press('Remove');

    const warning = await screen.findByText(/could not be reloaded/u);

    expect(warning).toBeInTheDocument();
  });
});
