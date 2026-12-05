/**
 * The YouTube track lookup (decisions 10 and 23): which links are videos, the
 * oEmbed request for one, and Wired Droid's reading of its title and channel.
 */

import * as v from 'valibot';

import type { Lookup, LookupResult } from './chain';
import { readService } from './readService';
import type { TrackGuess } from '../../lib/trackGuess';
import { cleanChannel, cleanTitle, splitArtist } from '../../lib/trackTitle';

/** The hosts whose links may be videos. */
const HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
  'www.youtube-nocookie.com',
]);

/** What a video id looks like. */
const VIDEO_ID = /^[\w-]{11}$/u;

/** The paths that name a video by their second segment. */
const PATH_ID = /^\/(?:shorts|live|embed|v)\/([^/]*)/u;

/** The suffix of a channel YouTube generates for an artist. */
const TOPIC_SUFFIX = ' - Topic';

/** The fields of an oEmbed answer the lookup reads. */
const OEmbedSchema = v.object({ title: v.string(), author_name: v.string() });

/** Where {@link url} names its video, if anywhere. */
function namedId(url: URL): string | null {
  if (url.hostname === 'youtu.be') {
    return url.pathname.slice(1).replace(/\/.*$/u, '');
  }
  if (url.pathname === '/watch') {
    return url.searchParams.get('v');
  }
  return PATH_ID.exec(url.pathname)?.[1] ?? null;
}

/** The video id {@link url} links to; null when it is no YouTube video link. */
export function youtubeVideoId(url: URL): string | null {
  const web = url.protocol === 'https:' || url.protocol === 'http:';
  if (!web || !HOSTS.has(url.hostname)) {
    return null;
  }
  const id = namedId(url);
  return id !== null && VIDEO_ID.test(id) ? id : null;
}

/** Wired Droid's reading of a video's title and channel. */
function names(
  title: string,
  channel: string,
): Pick<TrackGuess, 'title' | 'artist' | 'artistGuessed'> {
  const topic = channel.endsWith(TOPIC_SUFFIX);
  const split = topic ? null : splitArtist(title);
  if (split !== null) {
    return { ...split, artistGuessed: true };
  }
  const artist = cleanChannel(channel);
  return {
    title: cleanTitle(title),
    artist: artist === '' ? null : artist,
    artistGuessed: !topic,
  };
}

/** The video at {@link url}, read from its oEmbed answer. */
async function lookUp(url: URL, signal: AbortSignal): Promise<LookupResult> {
  // `handles` has accepted the link, so there is an id.
  const link = `https://www.youtube.com/watch?v=${String(youtubeVideoId(url))}`;
  const read = await readService(
    `https://www.youtube.com/oembed?url=${encodeURIComponent(link)}&format=json`,
    OEmbedSchema,
    signal,
  );
  if (!read.ok) {
    return read.error;
  }
  const named = names(read.value.title, read.value.author_name);
  if (named.title === '') {
    return { kind: 'failed', reason: 'unreadable' };
  }
  const rest = { album: null, lengthMs: null, externalLink: link, source: 'youtube' };
  return { kind: 'found', guess: { ...named, ...rest } };
}

/** YouTube's place in the chain. */
export const youtubeLookup: Lookup = {
  name: 'youtube',
  handles: (url) => youtubeVideoId(url) !== null,
  lookUp,
};
