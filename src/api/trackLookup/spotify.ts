/**
 * The Spotify track lookup (decisions 10 and 23): which links are tracks, and
 * the oEmbed request for one. oEmbed is all of Spotify a browser may read, and
 * it gives the title only.
 */

import * as v from 'valibot';

import type { Lookup, LookupResult } from './chain';
import { readService } from './readService';
import { cleanTitle } from '../../lib/trackTitle';

/** The path of a track, with or without a language; the capture is its id. */
const TRACK_PATH = /^\/(?:intl-[A-Za-z-]+\/)?track\/([A-Za-z0-9]{22})\/?$/u;

/** The field of an oEmbed answer the lookup reads; `author_name` is not reliably the artist. */
const OEmbedSchema = v.object({ title: v.string() });

/** The track id {@link url} links to; null when it is no Spotify track link. */
export function spotifyTrackId(url: URL): string | null {
  const web = url.protocol === 'https:' || url.protocol === 'http:';
  if (!web || url.hostname !== 'open.spotify.com') {
    return null;
  }
  return TRACK_PATH.exec(url.pathname)?.[1] ?? null;
}

/** The track at {@link url}, read from its oEmbed answer. */
async function lookUp(url: URL, signal: AbortSignal): Promise<LookupResult> {
  // `handles` has accepted the link, so there is an id.
  const link = `https://open.spotify.com/track/${String(spotifyTrackId(url))}`;
  const read = await readService(
    `https://open.spotify.com/oembed?url=${encodeURIComponent(link)}`,
    OEmbedSchema,
    signal,
  );
  if (!read.ok) {
    return read.error;
  }
  const title = cleanTitle(read.value.title);
  if (title === '') {
    return { kind: 'failed', reason: 'unreadable' };
  }
  return {
    kind: 'found',
    guess: {
      title,
      artist: null,
      artistGuessed: false,
      album: null,
      lengthMs: null,
      externalLink: link,
      source: 'spotify',
    },
  };
}

/** Spotify's place in the chain. */
export const spotifyLookup: Lookup = {
  name: 'spotify',
  handles: (url) => spotifyTrackId(url) !== null,
  lookUp,
};
