/**
 * The Spotify lookup: which links are tracks, the oEmbed request and how it
 * fails, and the title-only reading of its answer.
 */
import { describe, expect, it, vi } from 'vitest';

import { lookUpTrack } from './chain';
import { TRACK_LOOKUPS } from './lookups';
import { spotifyLookup, spotifyTrackId } from './spotify';
import { answerFetch, hangFetch } from '../../test/trackLookup';
import track from '../fixtures/trackLookup/spotify.json';

const ID = '4uLU6hMCjMI75M1A2tKUQC';
const CANONICAL = `https://open.spotify.com/track/${ID}`;
const LINK = new URL(`https://open.spotify.com/intl-de/track/${ID}?si=tracking`);

/** Looks {@link LINK} up with a signal nothing aborts. */
async function look(): ReturnType<typeof spotifyLookup.lookUp> {
  return spotifyLookup.lookUp(LINK, new AbortController().signal);
}

describe(spotifyTrackId, () => {
  it.each([
    CANONICAL,
    `http://open.spotify.com/track/${ID}`,
    `https://open.spotify.com/intl-de/track/${ID}`,
    `https://open.spotify.com/intl-pt-BR/track/${ID}`,
    `https://open.spotify.com/track/${ID}?si=abc123`,
    `https://open.spotify.com/track/${ID}/`,
    `https://open.spotify.com/track/${ID}#t`,
  ])('finds the track of %s', (link) => {
    expect(spotifyTrackId(new URL(link))).toBe(ID);
    expect(spotifyLookup.handles(new URL(link))).toBe(true);
  });

  it.each([
    `https://open.spotify.com/track/${ID.slice(1)}`,
    `https://open.spotify.com/track/${ID}x`,
    `https://open.spotify.com/album/${ID}`,
    `https://open.spotify.com/playlist/${ID}`,
    `https://open.spotify.com/artist/${ID}`,
    `https://open.spotify.com/episode/${ID}`,
    `https://open.spotify.com/embed/track/${ID}`,
    `https://spotify.com/track/${ID}`,
    `https://open.spotify.com.evil.example/track/${ID}`,
    `spotify:track:${ID}`,
    `ftp://open.spotify.com/track/${ID}`,
  ])('refuses %s', (link) => {
    expect(spotifyTrackId(new URL(link))).toBeNull();
    expect(spotifyLookup.handles(new URL(link))).toBe(false);
  });
});

describe('the Spotify lookup', () => {
  it('is in the chain, which does not handle a spotify: URI', async () => {
    const fetched = answerFetch(track);

    await expect(
      lookUpTrack(`spotify:track:${ID}`, TRACK_LOOKUPS, new AbortController().signal),
    ).resolves.toStrictEqual({ kind: 'notHandled' });
    expect(fetched).not.toHaveBeenCalled();
    expect(TRACK_LOOKUPS).toContain(spotifyLookup);
  });

  it('asks oEmbed for the encoded canonical link, without credentials or referrer', async () => {
    const fetched = answerFetch(track);

    await look();

    expect(fetched).toHaveBeenCalledExactlyOnceWith(
      `https://open.spotify.com/oembed?url=https%3A%2F%2Fopen.spotify.com%2Ftrack%2F${ID}`,
      {
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        mode: 'cors',
        signal: expect.any(AbortSignal) as AbortSignal,
      },
    );
  });

  it('reads the cleaned title and nothing else', async () => {
    answerFetch({ ...track, author_name: 'not the artist' });

    await expect(look()).resolves.toStrictEqual({
      kind: 'found',
      guess: {
        title: 'Never Gonna Give You Up',
        artist: null,
        artistGuessed: false,
        album: null,
        lengthMs: null,
        externalLink: CANONICAL,
        source: 'spotify',
      },
    });
  });

  it.each([
    ['a title empty once cleaned', { title: '(Official Video)' }],
    ['a bad shape', { name: 'Duvet' }],
    ['a body that is not JSON', '<html>'],
  ])('cannot read %s', async (_case, body) => {
    answerFetch(body);

    await expect(look()).resolves.toStrictEqual({ kind: 'failed', reason: 'unreadable' });
  });

  it('answers 404 with notFound', async () => {
    answerFetch({}, 404);

    await expect(look()).resolves.toStrictEqual({ kind: 'failed', reason: 'notFound' });
  });

  it('calls a thrown fetch a network failure', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('offline'));

    await expect(look()).resolves.toStrictEqual({ kind: 'failed', reason: 'network' });
  });

  it('gives up after 10 seconds', async () => {
    vi.useFakeTimers();
    hangFetch();
    const settled = vi.fn();
    const pending = look().then(settled);

    await vi.advanceTimersByTimeAsync(9999);

    expect(settled).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    await pending;

    expect(settled).toHaveBeenCalledExactlyOnceWith({ kind: 'failed', reason: 'network' });

    vi.useRealTimers();
  });
});
