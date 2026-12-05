/**
 * The MusicBrainz gap filling: when it asks, what it asks, which recording and
 * fields it takes, how it fails, and how fast it may go.
 */
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from 'vitest';

import type { GapField, LookupResult } from './chain';
import { completeFromMusicBrainz, MUSIC_BRAINZ_GATE } from './musicbrainz';
import type { TrackGuess } from '../../lib/trackGuess';
import { answerFetch, hangFetch } from '../../test/trackLookup';
import recorded from '../fixtures/trackLookup/musicbrainzRecording.json';

const SIGNAL = new AbortController().signal;

const GUESS: TrackGuess = {
  title: 'Never Gonna Give You Up',
  artist: 'Rick Astley',
  album: null,
  lengthMs: null,
  externalLink: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
  artistGuessed: true,
  source: 'youtube',
};

/** A found lookup of {@link GUESS} changed by {@link patch}. */
function found(patch: Partial<TrackGuess> = {}): LookupResult {
  return { kind: 'found', guess: { ...GUESS, ...patch } };
}

/** The query parameters of the first request {@link fetched} saw. */
function askedParams(fetched: MockInstance<typeof fetch>): Record<string, string> {
  const [input] = fetched.mock.calls[0] ?? [];
  return Object.fromEntries(new URL(new Request(input ?? '').url).searchParams);
}

/** One recording to take from, and what should come of it. */
type Taking = {
  readonly patch: Partial<TrackGuess>;
  readonly recording: object;
  readonly gaps: Partial<TrackGuess>;
  readonly fromMusicBrainz: readonly GapField[];
};

describe('when MusicBrainz is asked', () => {
  beforeEach(() => {
    MUSIC_BRAINZ_GATE.reset();
  });

  it('fills a YouTube track’s length and album from the first good, official match', async () => {
    const fetched = answerFetch(recorded);

    await expect(completeFromMusicBrainz(found(), SIGNAL)).resolves.toStrictEqual({
      kind: 'found',
      guess: { ...GUESS, album: 'Whenever You Need Somebody', lengthMs: 213_000 },
      fromMusicBrainz: ['album', 'length'],
    });
    expect(fetched).toHaveBeenCalledExactlyOnceWith(
      expect.stringMatching(/^https:\/\/musicbrainz\.org\/ws\/2\/recording\?query=/u),
      expect.objectContaining({ credentials: 'omit', referrerPolicy: 'no-referrer' }),
    );
    expect(fetched.mock.calls[0]?.[1]).not.toHaveProperty('headers');
  });

  it.each<[string, LookupResult]>([
    ['a complete track, as iTunes gives', found({ album: 'A', lengthMs: 1, source: 'itunes' })],
    ['a track with no artist, as Spotify gives', found({ artist: null, source: 'spotify' })],
    ['a blank artist', found({ artist: '  ' })],
    ['a blank title', found({ title: ' ' })],
    ['a failed lookup', { kind: 'failed', reason: 'network' }],
  ])('is not asked for %s', async (_case, result) => {
    const fetched = answerFetch(recorded);

    await expect(completeFromMusicBrainz(result, SIGNAL)).resolves.toBe(result);
    expect(fetched).not.toHaveBeenCalled();
  });

  it('escapes what Lucene would read as syntax', async () => {
    const fetched = answerFetch(recorded);

    await completeFromMusicBrainz(
      found({ artist: 'AC/DC && co || (x)', title: 'Say "Hi": 1/2 \\ a+b-c!{}[]^~*?' }),
      SIGNAL,
    );

    expect(askedParams(fetched)).toStrictEqual({
      query: String.raw`artist:"AC\/DC \&& co \|| \(x\)" AND recording:"Say \"Hi\"\: 1\/2 \\ a\+b\-c\!\{\}\[\]\^\~\*\?"`,
      fmt: 'json',
      limit: '5',
    });
  });
});

describe('what MusicBrainz fills', () => {
  beforeEach(() => {
    MUSIC_BRAINZ_GATE.reset();
  });

  it.each<[string, Taking]>([
    [
      'only the missing length',
      {
        patch: { album: 'Mine' },
        recording: { score: 90, length: 5, releases: [{ title: 'Other' }] },
        gaps: { album: 'Mine', lengthMs: 5 },
        fromMusicBrainz: ['length'],
      },
    ],
    [
      'only the missing album, the first without an official one',
      {
        patch: { lengthMs: 7 },
        recording: {
          score: 90,
          length: 5,
          releases: [{ title: 'One' }, { title: 'Two', status: 'Bootleg' }],
        },
        gaps: { album: 'One', lengthMs: 7 },
        fromMusicBrainz: ['album'],
      },
    ],
    [
      'no length that is not positive',
      {
        patch: {},
        recording: { score: 99, length: 0, releases: [{ title: 'One' }] },
        gaps: { album: 'One', lengthMs: null },
        fromMusicBrainz: ['album'],
      },
    ],
    [
      'no length that is not whole, nor a blank album',
      {
        patch: {},
        recording: { score: 99, length: 1.5, releases: [{ title: ' ' }] },
        gaps: { album: null, lengthMs: null },
        fromMusicBrainz: [],
      },
    ],
    [
      'nothing from a recording that knows neither',
      {
        patch: {},
        recording: { score: 99, length: null },
        gaps: { album: null, lengthMs: null },
        fromMusicBrainz: [],
      },
    ],
    [
      'no album from an untitled release',
      {
        patch: {},
        recording: { score: 99, releases: [{ status: 'Official' }] },
        gaps: { album: null, lengthMs: null },
        fromMusicBrainz: [],
      },
    ],
  ])('takes %s', async (_case, { patch, recording, gaps, fromMusicBrainz }) => {
    answerFetch({ recordings: [{ ...recording, title: 'X', 'artist-credit': [{ name: 'Y' }] }] });

    await expect(completeFromMusicBrainz(found(patch), SIGNAL)).resolves.toStrictEqual({
      kind: 'found',
      guess: { ...GUESS, ...gaps },
      fromMusicBrainz,
    });
  });

  it.each([
    ['no good match', { recordings: [{ score: 89, length: 5 }, { length: 6 }] }, 200],
    ['an unreadable answer', { recordings: 'none' }, 200],
    ['a body that is not JSON', '<html>', 200],
    ['a refusal', {}, 503],
  ])('keeps the lookup’s answer after %s', async (_case, body, status) => {
    answerFetch(body, status);
    const result = found();

    await expect(completeFromMusicBrainz(result, SIGNAL)).resolves.toBe(result);
  });

  it('keeps the lookup’s answer when the network fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('offline'));
    const result = found();

    await expect(completeFromMusicBrainz(result, SIGNAL)).resolves.toBe(result);
  });
});

describe('how fast MusicBrainz is asked', () => {
  beforeEach(() => {
    MUSIC_BRAINZ_GATE.reset();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    vi.spyOn(performance, 'now').mockImplementation(() => Date.now());
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('gives up after 10 seconds, keeping the lookup’s answer', async () => {
    hangFetch();
    const result = found();
    const pending = completeFromMusicBrainz(result, SIGNAL);

    await vi.advanceTimersByTimeAsync(10_000);

    await expect(pending).resolves.toBe(result);
  });

  it('holds a second request until a second after the first', async () => {
    const fetched = answerFetch(recorded);
    void completeFromMusicBrainz(found(), SIGNAL);
    await vi.advanceTimersByTimeAsync(300);
    const second = completeFromMusicBrainz(found(), SIGNAL);

    await vi.advanceTimersByTimeAsync(699);

    expect(fetched).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1);
    await second;

    expect(fetched).toHaveBeenCalledTimes(2);
  });

  it('sends nothing for a lookup aborted while waiting', async () => {
    const fetched = answerFetch(recorded);
    await completeFromMusicBrainz(found(), SIGNAL);
    const request = new AbortController();
    const result = found();
    const second = completeFromMusicBrainz(result, request.signal);

    request.abort();
    await vi.advanceTimersByTimeAsync(2000);

    await expect(second).resolves.toBe(result);
    expect(fetched).toHaveBeenCalledTimes(1);
  });
});
