/**
 * The SoundCloud track lookup (decisions 10 and 23): which links are tracks,
 * the oEmbed request for one, and Wired Droid's reading of its title and
 * uploader.
 */

import * as v from 'valibot';

import type { Lookup, LookupResult } from './chain';
import { readService } from './readService';
import { cleanTitle } from '../../lib/trackTitle';

/** The hosts whose links may be tracks. */
const HOSTS = new Set(['soundcloud.com', 'www.soundcloud.com', 'm.soundcloud.com']);

/** A path of exactly two segments, with or without a trailing `/`. */
const TRACK_PATH = /^\/([^/]+)\/([^/]+)\/?$/u;

/** The second segments that are a profile's pages, not tracks. */
const PROFILE_PAGES = new Set([
  'sets',
  'likes',
  'tracks',
  'albums',
  'reposts',
  'followers',
  'following',
  'popular-tracks',
  'comments',
]);

/** The fields of an oEmbed answer the lookup reads. */
const OEmbedSchema = v.object({ title: v.string(), author_name: v.string() });

/** The canonical link of the track {@link url} links to; null when it is none. */
export function soundcloudTrackLink(url: URL): string | null {
  const web = url.protocol === 'https:' || url.protocol === 'http:';
  if (!web || !HOSTS.has(url.hostname)) {
    return null;
  }
  const [, user, track] = TRACK_PATH.exec(url.pathname) ?? [];
  if (user === undefined || track === undefined || PROFILE_PAGES.has(track)) {
    return null;
  }
  return `https://soundcloud.com/${user}/${track}`;
}

/** The track's own name: oEmbed titles it "<track> by <uploader>". */
function trackTitle(title: string, uploader: string): string {
  const suffix = ` by ${uploader}`;
  return cleanTitle(title.endsWith(suffix) ? title.slice(0, -suffix.length) : title);
}

/** The track at {@link url}, read from its oEmbed answer. */
async function lookUp(url: URL, signal: AbortSignal): Promise<LookupResult> {
  // `handles` has accepted the link, so there is a canonical one.
  const link = String(soundcloudTrackLink(url));
  const read = await readService(
    `https://soundcloud.com/oembed?format=json&url=${encodeURIComponent(link)}`,
    OEmbedSchema,
    signal,
  );
  if (!read.ok) {
    return read.error;
  }
  const uploader = read.value.author_name;
  const title = trackTitle(read.value.title, uploader);
  if (title === '') {
    return { kind: 'failed', reason: 'unreadable' };
  }
  return {
    kind: 'found',
    guess: {
      title,
      artist: uploader === '' ? null : uploader,
      // The uploader is not necessarily the artist.
      artistGuessed: true,
      album: null,
      lengthMs: null,
      externalLink: link,
      source: 'soundcloud',
    },
  };
}

/** SoundCloud's place in the chain. */
export const soundcloudLookup: Lookup = {
  name: 'soundcloud',
  handles: (url) => soundcloudTrackLink(url) !== null,
  lookUp,
};
