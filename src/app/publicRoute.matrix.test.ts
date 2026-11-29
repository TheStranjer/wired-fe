/**
 * Tests for Matrix routes and the signed-out visitor (decision 4, WFE-375): a
 * Matrix route is no public read, so no instance reads it, nothing is opened
 * or detected for it, and the hint it gets says no account has Matrix.
 */
import { describe, expect, it, vi } from 'vitest';

import { openPublicRoute, publicCandidate, publicOrigin, routeArea } from './publicRoute';
import { depsOf } from './publicRouteHarness';
import { routeHint } from './routeHint';
import type { Detect } from '../capabilities/detect';
import type { Route } from '../lib/route';
import type { Dispatch } from '../state/StateContext';
import { fakeCommandContext } from '../test/commandContext';
import { ORIGIN } from '../test/hashRoute';

const ROUTES: readonly Route[] = [
  { kind: 'matrixAlias', value: '#lain:wired.example' },
  { kind: 'matrixRoom', value: '!room:wired.example', event: '$e' },
  { kind: 'matrixUser', value: '@lain:wired.example' },
];

describe('Matrix routes and a signed-out visitor', () => {
  it.each(ROUTES)('is no read of an area, and no instance reads %j', (route) => {
    const config = { instances: { mode: 'same-origin' } } as const;

    expect(routeArea(route)).toBeNull();
    expect(publicOrigin(route, config.instances, ORIGIN)).toBeNull();
    expect(publicCandidate(route, config, ORIGIN)).toBeNull();
  });

  it.each(ROUTES)('opens nothing and detects nothing for %j', async (route) => {
    const dispatch = vi.fn<Dispatch>();
    const detect = vi.fn<Detect>();
    const { stores } = fakeCommandContext();
    const config = { instances: { mode: 'same-origin' } } as const;

    await expect(
      openPublicRoute(route, depsOf({ dispatch, config, detect, stores }, ORIGIN)),
    ).resolves.toBe(false);
    expect(detect).not.toHaveBeenCalled();
    expect(dispatch).not.toHaveBeenCalled();
  });

  it.each(ROUTES)('has a hint that says no account has Matrix for %j', (route) => {
    expect(routeHint(route)).toBe(
      'No signed-in account has Matrix, so the link cannot be opened. Type /connect to log in with one.',
    );
  });
});
