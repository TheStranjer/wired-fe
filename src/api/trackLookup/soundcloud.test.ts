/**
 * The SoundCloud lookup: which links are tracks, the oEmbed request and how it
 * fails, the reading of titles and uploaders, and its place in the chain.
 */
import { describe, expect, it, vi } from 'vitest';

import { lookUpTrack } from './chain';
import { TRACK_LOOKUPS } from './lookups';
import { soundcloudLookup, soundcloudTrackLink } from './soundcloud';
import { answerFetch, hangFetch } from '../../test/trackLookup';
import recorded from '../fixtures/trackLookup/soundcloud.json';

const CANONICAL = 'https://soundcloud.com/forss/flickermood';
const OEMBED = `https://soundcloud.com/oembed?format=json&url=${encodeURIComponent(CANONICAL)}`;
const LINK = new URL('https://m.soundcloud.com/forss/flickermood/?si=tracking#t=10');

/** Looks {@link LINK} up with a signal nothing aborts. */
async function look(): ReturnType<typeof soundcloudLookup.lookUp> {
  return soundcloudLookup.lookUp(LINK, new AbortController().signal);
}

describe(soundcloudTrackLink, () => {
  it.each([
    'https://soundcloud.com/forss/flickermood',
    'https://soundcloud.com/forss/flickermood/',
    'https://www.soundcloud.com/forss/flickermood?in=forss/sets/soulhack',
    'http://m.soundcloud.com/forss/flickermood/#t=1:00',
    LINK.href,
  ])('finds the track of %s', (link) => {
    expect(soundcloudTrackLink(new URL(link))).toBe(CANONICAL);
    expect(soundcloudLookup.handles(new URL(link))).toBe(true);
  });

  it.each([
    ...[
      'sets',
      'likes',
      'tracks',
      'albums',
      'reposts',
      'followers',
      'following',
      'popular-tracks',
      'comments',
    ].map((page) => `https://soundcloud.com/forss/${page}`),
    'https://soundcloud.com/',
    'https://soundcloud.com/forss',
    'https://soundcloud.com/forss/',
    'https://soundcloud.com/forss/sets/soulhack',
    'https://soundcloud.com/forss/flickermood//',
    'https://on.soundcloud.com/forss/flickermood',
    'https://soundcloud.com.evil.example/forss/flickermood',
    'ftp://soundcloud.com/forss/flickermood',
  ])('refuses %s', (link) => {
    expect(soundcloudTrackLink(new URL(link))).toBeNull();
    expect(soundcloudLookup.handles(new URL(link))).toBe(false);
  });
});

describe('the SoundCloud lookup', () => {
  it('asks oEmbed for the canonical link, without credentials or referrer', async () => {
    const fetched = answerFetch(recorded);

    await look();

    expect(fetched).toHaveBeenCalledExactlyOnceWith(OEMBED, {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      mode: 'cors',
      signal: expect.any(AbortSignal) as AbortSignal,
    });
  });

  it.each([
    ['the uploader off the title', recorded, { title: 'Flickermood', artist: 'Forss' }],
    [
      'a title without the suffix as it is',
      { title: 'Stand by Me', author_name: 'Forss' },
      { title: 'Stand by Me', artist: 'Forss' },
    ],
    [
      'a cleaned title',
      { title: 'Duvet (Official Audio) by boa', author_name: 'boa' },
      { title: 'Duvet', artist: 'boa' },
    ],
    [
      'an uploader with no name',
      { title: 'Duvet', author_name: '' },
      { title: 'Duvet', artist: null },
    ],
  ])('reads %s', async (_case, body, names) => {
    answerFetch(body);

    await expect(look()).resolves.toStrictEqual({
      kind: 'found',
      guess: {
        ...names,
        artistGuessed: true,
        album: null,
        lengthMs: null,
        externalLink: CANONICAL,
        source: 'soundcloud',
      },
    });
  });

  it.each([
    ['a title empty once cleaned', { title: '(Official Audio) by x', author_name: 'x' }],
    ['a bad shape', { title: 'Duvet' }],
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
    const pending = look();

    await vi.advanceTimersByTimeAsync(10_000);

    await expect(pending).resolves.toStrictEqual({ kind: 'failed', reason: 'network' });

    vi.useRealTimers();
  });
});

describe('SoundCloud in the chain', () => {
  it('is reached by a SoundCloud link', async () => {
    const fetched = answerFetch(recorded);

    const result = await lookUpTrack(CANONICAL, TRACK_LOOKUPS, new AbortController().signal);

    expect(result).toMatchObject({ kind: 'found', guess: { source: 'soundcloud' } });
    expect(fetched).toHaveBeenCalledExactlyOnceWith(OEMBED, expect.anything());
  });

  it('is never reached by a YouTube link', async () => {
    const asked = vi.spyOn(soundcloudLookup, 'lookUp');
    answerFetch({}, 404);

    await lookUpTrack('https://youtu.be/dQw4w9WgXcQ', TRACK_LOOKUPS, new AbortController().signal);

    expect(asked).not.toHaveBeenCalled();
  });
});
