/**
 * Tests for the argument choices of `/notifications` (decision 6): the filter
 * and cycling words after the command and its aliases, each described, with
 * `reactions` only where the active window's instance offers them.
 */
import { describe, expect, it } from 'vitest';

import { argumentProvider } from './argumentProvider';
import { startCompletion } from './complete';
import { command as notifications } from './defs/notifications';
import { buildRegistry } from './registry';
import { capabilitiesOn } from '../capabilities/testCapabilities';
import { FILTER_STEPS, NOTIFICATION_FILTERS } from '../lib/notificationFilter';
import { type AppState, initialAppState } from '../state/appState';
import { appReducer } from '../state/reducer';
import { accountOn, signedInOn } from '../test/backendSessions';
import { describedRow } from '../test/describedRow';
import type { WindowRef } from '../windows/model';

const ACCOUNT = accountOn('https://wired.example', 'lain');

/** A session whose notifications window is active, on a Wired with {@link flags}. */
function sessionWith(flags: readonly 'emojiReactions'[]): AppState {
  const ref: WindowRef = { kind: 'notifications', accountKey: ACCOUNT.key, target: null };
  return [
    ...signedInOn(ACCOUNT, capabilitiesOn('wired', flags)),
    { type: 'windows', action: { type: 'open', ref, title: 'notifs' } } as const,
  ].reduce(appReducer, initialAppState());
}

/** The provider over the real `/notifications` (and `/n`, `/notifs`) in {@link state}. */
function providerIn(state: AppState): ReturnType<typeof argumentProvider> {
  const built = buildRegistry([notifications]);
  if (!built.ok) {
    throw new Error(built.error);
  }
  return argumentProvider(built.value, { capabilities: null, state });
}

/** The candidates Tab offers at the end of {@link text}. */
function offered(text: string, reactions = true): readonly string[] {
  const provider = providerIn(sessionWith(reactions ? ['emojiReactions'] : []));
  return startCompletion(text, text.length, [provider])?.state.candidates ?? [];
}

describe('notification choices', () => {
  it('completes the filter words after the command and its aliases', () => {
    expect(offered('/notifications m')).toStrictEqual(['mentions']);
    expect(offered('/n f')).toStrictEqual(['favourites', 'follows']);
    expect(offered('/notifs P')).toStrictEqual(['polls', 'prev']);
    expect(offered('/notifications n')).toStrictEqual(['next']);
  });

  it('offers every filter and cycling word right after the command', () => {
    expect(offered('/notifications ')).toStrictEqual(
      [...NOTIFICATION_FILTERS, ...FILTER_STEPS].toSorted((a, b) => a.localeCompare(b)),
    );
  });

  it('offers reactions only where they exist', () => {
    expect(offered('/notifications r')).toStrictEqual(['reactions']);
    expect(offered('/notifications r', false)).toStrictEqual([]);
    expect(offered('/notifications ', false)).not.toContain('reactions');
  });

  it('offers no reactions while the instance is unknown', () => {
    const provider = providerIn(initialAppState());

    expect(provider.candidates('r', '/notifications ')).toStrictEqual([]);
  });

  it('leaves other words and later arguments alone', () => {
    expect(offered('/notifications @a')).toStrictEqual([]);
    expect(offered('/notifications mentions b')).toStrictEqual([]);
    expect(offered('/home m')).toStrictEqual([]);
    expect(providerIn(initialAppState()).accepts('m', false)).toBe(false);
  });

  it('describes every word, with a detail for reactions and the cycling words', () => {
    const provider = providerIn(sessionWith(['emojiReactions']));
    for (const word of offered('/notifications ')) {
      expect(describedRow(provider, word, '/notifications ').description).toMatch(/\S/u);
    }

    expect(describedRow(provider, 'mentions', '/n ')).toStrictEqual({
      word: 'mentions',
      label: 'mentions',
      description: 'Replies and posts that mention you',
    });
    expect(describedRow(provider, 'reactions', '/n ').detail).toMatch(/\S/u);
    expect(describedRow(provider, 'next', '/n ').detail).toMatch(/\S/u);
    expect(describedRow(provider, 'prev', '/n ').detail).toMatch(/\S/u);
  });
});
