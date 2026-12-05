/**
 * The lookup chain: what it refuses to look up, the order it asks in, and
 * which answer it keeps.
 */
import { describe, expect, it, vi } from 'vitest';

import { type Lookup, type LookupResult, lookUpTrack } from './chain';
import { TRACK_LOOKUPS } from './lookups';

const SIGNAL = new AbortController().signal;

const FOUND: LookupResult = {
  kind: 'found',
  guess: {
    title: 'Duvet',
    artist: null,
    album: null,
    lengthMs: null,
    externalLink: 'https://music.example/duvet',
    artistGuessed: false,
    source: 'second',
  },
};

/** A lookup that handles links when {@link handles}, answering {@link result}. */
function lookup(result: LookupResult, handles = true): Lookup {
  return {
    name: result.kind,
    handles: () => handles,
    lookUp: vi.fn<Lookup['lookUp']>().mockResolvedValue(result),
  };
}

describe(lookUpTrack, () => {
  it.each(['', 'Duvet', 'ftp://music.example/a', 'https:///path', 'https://', 'http://[bad'])(
    'does not handle %j',
    async (text) => {
      const only = lookup(FOUND);

      await expect(lookUpTrack(text, [only], SIGNAL)).resolves.toStrictEqual({
        kind: 'notHandled',
      });
      expect(only.lookUp).not.toHaveBeenCalled();
    },
  );

  it('does not handle a host no lookup knows', async () => {
    await expect(
      lookUpTrack('https://music.example/duvet', TRACK_LOOKUPS, SIGNAL),
    ).resolves.toStrictEqual({ kind: 'notHandled' });
  });

  it('stops at the first track found, in order, skipping those that do not handle it', async () => {
    const other = lookup({ kind: 'failed', reason: 'network' }, false);
    const first = lookup({ kind: 'failed', reason: 'notFound' });
    const second = lookup(FOUND);
    const third = lookup(FOUND);

    const result = await lookUpTrack(
      '  https://music.example/duvet  ',
      [other, first, second, third],
      SIGNAL,
    );

    expect(result).toBe(FOUND);
    expect(other.lookUp).not.toHaveBeenCalled();
    expect(first.lookUp).toHaveBeenCalledExactlyOnceWith(
      new URL('https://music.example/duvet'),
      SIGNAL,
    );
    expect(third.lookUp).not.toHaveBeenCalled();
  });

  it('answers the last failure when none finds it', async () => {
    const lookups = [
      lookup({ kind: 'failed', reason: 'network' }),
      lookup({ kind: 'failed', reason: 'unreadable' }),
      lookup({ kind: 'notHandled' }),
    ];

    await expect(lookUpTrack('https://music.example', lookups, SIGNAL)).resolves.toStrictEqual({
      kind: 'failed',
      reason: 'unreadable',
    });
  });
});
