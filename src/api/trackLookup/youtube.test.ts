/**
 * The YouTube lookup: which links are videos, the oEmbed request and how it
 * fails, and the reading of titles and channels.
 */
import { describe, expect, it, vi } from 'vitest';

import { youtubeLookup, youtubeVideoId } from './youtube';
import { answerFetch, hangFetch } from '../../test/trackLookup';
import split from '../fixtures/trackLookup/youtubeSplit.json';
import topic from '../fixtures/trackLookup/youtubeTopic.json';
import vevo from '../fixtures/trackLookup/youtubeVevo.json';

const ID = 'dQw4w9WgXcQ';
const CANONICAL = `https://www.youtube.com/watch?v=${ID}`;
const LINK = new URL(`https://youtu.be/${ID}?si=tracking`);

/** Looks {@link LINK} up with a signal nothing aborts. */
async function look(
  signal = new AbortController().signal,
): ReturnType<typeof youtubeLookup.lookUp> {
  return youtubeLookup.lookUp(LINK, signal);
}

/** The guess for the video, apart from its names. */
const REST = { album: null, lengthMs: null, externalLink: CANONICAL, source: 'youtube' };

describe(youtubeVideoId, () => {
  it.each([
    `https://youtube.com/watch?v=${ID}`,
    `https://www.youtube.com/watch?list=x&v=${ID}`,
    `http://m.youtube.com/watch?v=${ID}`,
    `https://music.youtube.com/watch?v=${ID}`,
    `https://youtu.be/${ID}`,
    `https://youtu.be/${ID}/more`,
    `https://www.youtube-nocookie.com/embed/${ID}`,
    `https://www.youtube.com/shorts/${ID}`,
    `https://www.youtube.com/live/${ID}?feature=share`,
    `https://www.youtube.com/v/${ID}/`,
  ])('finds the video of %s', (link) => {
    expect(youtubeVideoId(new URL(link))).toBe(ID);
    expect(youtubeLookup.handles(new URL(link))).toBe(true);
  });

  it.each([
    'https://youtu.be/short',
    'https://youtu.be/',
    `https://www.youtube.com/watch?v=${ID}x`,
    'https://www.youtube.com/watch?v=dQw4w9WgXc!',
    'https://www.youtube.com/watch',
    'https://www.youtube.com/@RickAstleyYT',
    'https://www.youtube.com/playlist?list=PL123',
    'https://www.youtube.com/shorts/',
    `https://vimeo.com/watch?v=${ID}`,
    `https://youtube.com.evil.example/watch?v=${ID}`,
    `ftp://www.youtube.com/watch?v=${ID}`,
  ])('refuses %s', (link) => {
    expect(youtubeVideoId(new URL(link))).toBeNull();
    expect(youtubeLookup.handles(new URL(link))).toBe(false);
  });
});

describe('the YouTube lookup', () => {
  it('asks oEmbed for the canonical link, without credentials or referrer', async () => {
    const fetched = answerFetch(topic);

    await look();

    expect(fetched).toHaveBeenCalledExactlyOnceWith(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(CANONICAL)}&format=json`,
      {
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        mode: 'cors',
        signal: expect.any(AbortSignal) as AbortSignal,
      },
    );
  });

  it.each([
    ['a Topic channel', topic, { title: 'Get Lucky', artist: 'Daft Punk', artistGuessed: false }],
    [
      'a split title',
      split,
      { title: 'Never Gonna Give You Up', artist: 'Rick Astley', artistGuessed: true },
    ],
    ['a VEVO channel', vevo, { title: 'Duvet', artist: 'boa', artistGuessed: true }],
    [
      'a channel with no name left',
      { title: 'Duvet', author_name: 'VEVO' },
      { title: 'Duvet', artist: null, artistGuessed: true },
    ],
  ])('reads %s', async (_case, body, names) => {
    answerFetch(body);

    await expect(look()).resolves.toStrictEqual({ kind: 'found', guess: { ...names, ...REST } });
  });

  it.each([
    ['a title empty once cleaned', { title: '(Official Video)', author_name: 'x' }, 200],
    ['a bad shape', { title: 'Duvet' }, 200],
    ['a body that is not JSON', '<html>', 200],
  ])('cannot read %s', async (_case, body, status) => {
    answerFetch(body, status);

    await expect(look()).resolves.toStrictEqual({ kind: 'failed', reason: 'unreadable' });
  });

  it.each([
    [401, 'notFound'],
    [403, 'notFound'],
    [404, 'notFound'],
    [500, 'network'],
  ])('answers %i with %s', async (status, reason) => {
    answerFetch({}, status);

    await expect(look()).resolves.toStrictEqual({ kind: 'failed', reason });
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

  it('ends when its caller aborts it', async () => {
    hangFetch();
    const request = new AbortController();
    const pending = look(request.signal);

    request.abort();

    await expect(pending).resolves.toStrictEqual({ kind: 'failed', reason: 'network' });
  });

  it('ends at once when already aborted', async () => {
    hangFetch();

    await expect(look(AbortSignal.abort())).resolves.toStrictEqual({
      kind: 'failed',
      reason: 'network',
    });
  });
});
