/**
 * What a lookup does to a scrobble form: what it fills, what it leaves as the
 * user typed it, and that only the awaited answer counts.
 */
import { describe, expect, it } from 'vitest';

import { appReducer } from './reducer';
import { scrobbleForm } from './scrobbleForm';
import { lookedUpPatch, startedPatch, typedPatch } from './scrobbleLookup';
import type { LookupResult } from '../api/trackLookup/chain';
import { WIRED_CAPABILITIES } from '../capabilities/testCapabilities';
import { SCROBBLE_WINDOW, scrobbleState } from '../test/scrobble';

const BASE = scrobbleState(WIRED_CAPABILITIES);
const EMPTY = scrobbleForm(BASE, SCROBBLE_WINDOW);

const FOUND: Extract<LookupResult, { kind: 'found' }> = {
  kind: 'found',
  guess: {
    title: 'Duvet',
    artist: 'bôa',
    album: 'Twilight',
    lengthMs: 202_000,
    externalLink: 'https://music.example/duvet',
    artistGuessed: true,
    source: 'youtube',
  },
};

describe(lookedUpPatch, () => {
  it('fills every field the guess has', () => {
    expect(lookedUpPatch(EMPTY, FOUND)).toStrictEqual({
      link: 'https://music.example/duvet',
      title: 'Duvet',
      artist: 'bôa',
      album: 'Twilight',
      length: '3:22',
      fromMusicBrainz: new Set(),
      lookup: { kind: 'filled', source: 'youtube', artistGuessed: true },
    });
  });

  it('leaves what was typed, and has nothing to check about a typed artist', () => {
    const typed = { ...EMPTY, ...typedPatch(EMPTY, 'artist', 'me') };

    const patch = lookedUpPatch(typed, FOUND);

    expect(patch).not.toHaveProperty('artist');
    expect(patch.lookup).toStrictEqual({ kind: 'filled', source: 'youtube', artistGuessed: false });
  });

  it.each([
    [{ kind: 'notHandled' }, { kind: 'notHandled' }],
    [
      { kind: 'failed', reason: 'network' },
      { kind: 'failed', reason: 'network' },
    ],
  ] as const)('records %j', (result, lookup) => {
    expect(lookedUpPatch(EMPTY, result)).toStrictEqual({ lookup });
  });
});

describe('the fields MusicBrainz filled', () => {
  const guessed: LookupResult = { ...FOUND, fromMusicBrainz: ['album', 'length'] };
  const marked = { ...EMPTY, ...lookedUpPatch(EMPTY, guessed) };

  it('are marked, but not one the user typed in', () => {
    const typed = { ...EMPTY, ...typedPatch(EMPTY, 'album', 'mine') };

    expect(marked.fromMusicBrainz).toStrictEqual(new Set(['album', 'length']));
    expect(lookedUpPatch(typed, guessed).fromMusicBrainz).toStrictEqual(new Set(['length']));
  });

  it('lose their mark when edited, or filled by the service itself', () => {
    const edited = typedPatch(marked, 'album', 'mine');

    expect(edited.fromMusicBrainz).toStrictEqual(new Set(['length']));
    expect(typedPatch(marked, 'title', 'x')).not.toHaveProperty('fromMusicBrainz');
    expect(lookedUpPatch(marked, FOUND).fromMusicBrainz).toStrictEqual(new Set());
  });

  it('keep their mark while a later answer leaves them be', () => {
    const bare: LookupResult = { ...FOUND, guess: { ...FOUND.guess, album: null } };

    expect(lookedUpPatch(marked, bare).fromMusicBrainz).toStrictEqual(new Set(['album']));
  });
});

describe(startedPatch, () => {
  it('takes the link to rewrite and keeps the other typed fields', () => {
    const typed = { ...EMPTY, typed: new Set(['link', 'title'] as const) };
    const request = new AbortController();

    expect(startedPatch(typed, request)).toStrictEqual({
      lookup: { kind: 'running', request },
      asked: false,
      typed: new Set(['title']),
    });
  });
});

describe('the answer to a lookup', () => {
  it('is ignored unless its lookup is the one running', () => {
    const request = new AbortController();
    const running = appReducer(BASE, {
      type: 'scrobbleEdit',
      windowId: SCROBBLE_WINDOW,
      patch: startedPatch(EMPTY, request),
    });
    const answer = { type: 'scrobbleLookedUp', windowId: SCROBBLE_WINDOW, result: FOUND } as const;

    const stale = appReducer(running, { ...answer, request: new AbortController() });
    const idle = appReducer(BASE, { ...answer, request });
    const taken = appReducer(running, { ...answer, request });

    expect(stale).toBe(running);
    expect(idle).toBe(BASE);
    expect(scrobbleForm(taken, SCROBBLE_WINDOW).title).toBe('Duvet');
  });
});
