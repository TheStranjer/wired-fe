/**
 * The Apple Music / iTunes lookup: which links are songs, the lookup request
 * and how it fails, and the mapping of Apple's answer.
 */
import { describe, expect, it, vi } from 'vitest';

import { itunesLookup, itunesTrack } from './itunes';
import { answerFetch, hangFetch } from '../../test/trackLookup';
import recorded from '../fixtures/trackLookup/itunesLookup.json';

const PASTED = 'https://music.apple.com/gb/album/get-lucky/617154241?i=617154366';

/** The guess for the recorded answer. */
const GUESS = {
  title: 'Get Lucky (feat. Pharrell Williams & Nile Rodgers)',
  artist: 'Daft Punk',
  album: 'Random Access Memories',
  lengthMs: 369_626,
  externalLink: 'https://music.apple.com/us/album/get-lucky/617154241?i=617154366',
  artistGuessed: false,
  source: 'itunes',
};

/** Looks {@link link} up with a signal nothing aborts. */
async function look(link = PASTED): ReturnType<typeof itunesLookup.lookUp> {
  return itunesLookup.lookUp(new URL(link), new AbortController().signal);
}

/** An answer holding one track with {@link fields}. */
function oneTrack(fields: object): object {
  return { resultCount: 1, results: [{ wrapperType: 'track', trackName: 'Duvet', ...fields }] };
}

/** What {@link oneTrack} with no other fields maps to. */
const BARE = {
  title: 'Duvet',
  artist: null,
  album: null,
  lengthMs: null,
  externalLink: PASTED,
  artistGuessed: false,
  source: 'itunes',
};

describe(itunesTrack, () => {
  it.each([
    ['https://music.apple.com/us/album/name/123456789?i=987654321', 'us'],
    ['https://music.apple.com/gb/song/name/987654321', 'gb'],
    ['https://music.apple.com/JP/song/name/987654321/', 'jp'],
    ['https://music.apple.com/album/name/123456789?i=987654321', 'us'],
    ['https://music.apple.com/song/987654321', 'us'],
    ['https://geo.music.apple.com/de/album/name/123456789?i=987654321', 'de'],
    ['http://itunes.apple.com/us/album/name/id123456789?i=987654321&uo=4', 'us'],
  ])('finds the song of %s', (link, country) => {
    expect(itunesTrack(new URL(link))).toStrictEqual({ id: '987654321', country });
    expect(itunesLookup.handles(new URL(link))).toBe(true);
  });

  it.each([
    'https://music.apple.com/us/album/name/123456789',
    'https://music.apple.com/us/album/name/123456789?i=98x',
    'https://music.apple.com/us/album/name/123456789?i=',
    'https://music.apple.com/us/song/name',
    'https://music.apple.com/us/artist/daft-punk/5468295',
    'https://music.apple.com/us/playlist/name/pl.123?i=987654321',
    'https://music.apple.com/',
    'https://apple.com/us/song/name/987654321',
    'https://music.apple.com.evil.example/us/song/name/987654321',
    'ftp://music.apple.com/us/song/name/987654321',
  ])('refuses %s', (link) => {
    expect(itunesTrack(new URL(link))).toBeNull();
    expect(itunesLookup.handles(new URL(link))).toBe(false);
  });
});

describe('the iTunes lookup', () => {
  it('asks for the song in its storefront, without credentials or referrer', async () => {
    const fetched = answerFetch(recorded);

    await look();

    expect(fetched).toHaveBeenCalledExactlyOnceWith(
      'https://itunes.apple.com/lookup?id=617154366&entity=song&country=gb',
      {
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        mode: 'cors',
        signal: expect.any(AbortSignal) as AbortSignal,
      },
    );
  });

  it('maps the first track with a name, without the tracking parameter', async () => {
    answerFetch(recorded);

    await expect(look()).resolves.toStrictEqual({ kind: 'found', guess: GUESS });
  });

  it.each([
    ['only a name, keeping the pasted link', {}, {}],
    ['a padded name', { trackName: ' Duvet ' }, {}],
    ['blank names', { artistName: '', collectionName: ' ' }, {}],
    ['a zero length', { trackTimeMillis: 0 }, {}],
    ['a negative length', { trackTimeMillis: -5 }, {}],
    ['a fractional length', { trackTimeMillis: 1.5 }, {}],
    ['fields of the wrong type', { artistName: 7, trackTimeMillis: '9', trackViewUrl: null }, {}],
    ['a page that is no web address', { trackViewUrl: 'javascript:alert(1)' }, {}],
    [
      'a page with only the tracking parameter',
      { trackViewUrl: 'https://music.apple.com/us/song/987654321?uo=4' },
      { externalLink: 'https://music.apple.com/us/song/987654321' },
    ],
    [
      'a page whose tracking parameter comes first',
      { trackViewUrl: 'https://music.apple.com/us/album/1?uo=4&i=2' },
      { externalLink: 'https://music.apple.com/us/album/1?i=2' },
    ],
  ])('reads %s', async (_case, fields, expected) => {
    answerFetch(oneTrack(fields));

    await expect(look()).resolves.toStrictEqual({
      kind: 'found',
      guess: { ...BARE, ...expected },
    });
  });

  it.each([
    ['no results', []],
    ['only an album', [{ wrapperType: 'collection', trackName: 'Duvet' }]],
    ['a track with no name', [{ wrapperType: 'track' }]],
    ['a result that is no object', [null]],
  ])('finds nothing in %s', async (_case, results) => {
    answerFetch({ resultCount: results.length, results });

    await expect(look()).resolves.toStrictEqual({ kind: 'failed', reason: 'notFound' });
  });

  it.each([
    ['a bad shape', { results: [] }],
    ['a body that is not JSON', '<html>'],
  ])('cannot read %s', async (_case, body) => {
    answerFetch(body);

    await expect(look()).resolves.toStrictEqual({ kind: 'failed', reason: 'unreadable' });
  });

  it('calls a thrown fetch a network failure, without trying again', async () => {
    const fetched = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('offline'));

    await expect(look()).resolves.toStrictEqual({ kind: 'failed', reason: 'network' });
    expect(fetched).toHaveBeenCalledExactlyOnceWith(
      'https://itunes.apple.com/lookup?id=617154366&entity=song&country=gb',
      expect.anything(),
    );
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

  it('asks nothing for a link it does not handle', async () => {
    const fetched = answerFetch(recorded);

    await expect(look('https://music.apple.com/us/artist/x/1')).resolves.toStrictEqual({
      kind: 'notHandled',
    });
    expect(fetched).not.toHaveBeenCalled();
  });
});
