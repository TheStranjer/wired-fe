/**
 * The Apple Music / iTunes track lookup (decisions 10 and 23): which links name
 * a song, the iTunes Search API `lookup` request for one, and the mapping of
 * Apple's music metadata. Apple limits the API to about 20 requests a minute,
 * so nothing here retries.
 */

import * as v from 'valibot';

import type { Lookup, LookupResult } from './chain';
import { readService } from './readService';
import type { TrackGuess } from '../../lib/trackGuess';
import { webUrl } from '../../lib/webUrl';

/** The hosts whose links may be songs. */
const HOSTS = new Set(['music.apple.com', 'geo.music.apple.com', 'itunes.apple.com']);

/** A storefront path segment: a two-letter country. */
const STOREFRONT = /^[a-z]{2}$/iu;

/** What a track id looks like. */
const TRACK_ID = /^\d+$/u;

/** The storefront of a link that names none. */
const DEFAULT_COUNTRY = 'us';

/** The song a link names, in one country's store. */
type ItunesTrack = { readonly id: string; readonly country: string };

/** The top level of a lookup answer. */
const AnswerSchema = v.object({ resultCount: v.number(), results: v.array(v.unknown()) });

/** A field read as absent when it is not what it should be. */
const LooseString = v.fallback(v.optional(v.string()), undefined);

/** The fields of one result the lookup reads. */
const ResultSchema = v.object({
  wrapperType: LooseString,
  trackName: LooseString,
  artistName: LooseString,
  collectionName: LooseString,
  trackTimeMillis: v.fallback(v.optional(v.number()), undefined),
  trackViewUrl: LooseString,
});

/** One result of a lookup. */
type Entry = v.InferOutput<typeof ResultSchema>;

/** What the path (without its storefront) names as the track id; empty when nothing. */
function namedId(path: readonly string[], url: URL): string {
  if (path[0] === 'album') {
    return url.searchParams.get('i') ?? '';
  }
  return path[0] === 'song' ? path.slice(-1).join('') : '';
}

/** The song {@link url} links to; null when it is no Apple song link. */
export function itunesTrack(url: URL): ItunesTrack | null {
  const web = url.protocol === 'https:' || url.protocol === 'http:';
  if (!web || !HOSTS.has(url.hostname)) {
    return null;
  }
  const segments = url.pathname.split('/').filter((segment) => segment !== '');
  const [first = ''] = segments;
  const stored = STOREFRONT.test(first);
  const id = namedId(stored ? segments.slice(1) : segments, url);
  if (!TRACK_ID.test(id)) {
    return null;
  }
  return { id, country: stored ? first.toLowerCase() : DEFAULT_COUNTRY };
}

/** The first of {@link results} that is a track with a name. */
function firstTrack(results: readonly unknown[]): (Entry & { trackName: string }) | null {
  for (const result of results) {
    const parsed = v.safeParse(ResultSchema, result);
    if (!parsed.success || parsed.output.wrapperType !== 'track') {
      continue;
    }
    const trackName = parsed.output.trackName?.trim() ?? '';
    if (trackName !== '') {
      return { ...parsed.output, trackName };
    }
  }
  return null;
}

/** {@link value}, or null when it is missing or blank. */
function present(value: string | undefined): string | null {
  return value === undefined || value.trim() === '' ? null : value;
}

/** Apple's page for the track without its `uo` tracking parameter, else {@link pasted}. */
function trackLink(viewUrl: string | undefined, pasted: URL): string {
  const web = webUrl(viewUrl ?? '');
  if (web === null) {
    return pasted.href;
  }
  const link = new URL(web);
  link.searchParams.delete('uo');
  return link.href;
}

/** {@link entry} as the form's guess; Apple's names are real, so none is cleaned or guessed. */
function guess(entry: Entry & { trackName: string }, pasted: URL): TrackGuess {
  const length = entry.trackTimeMillis ?? 0;
  return {
    title: entry.trackName,
    artist: present(entry.artistName),
    album: present(entry.collectionName),
    lengthMs: Number.isInteger(length) && length > 0 ? length : null,
    externalLink: trackLink(entry.trackViewUrl, pasted),
    artistGuessed: false,
    source: 'itunes',
  };
}

/** The song at {@link url}, read from the iTunes lookup API. */
async function lookUp(url: URL, signal: AbortSignal): Promise<LookupResult> {
  const song = itunesTrack(url);
  if (song === null) {
    return { kind: 'notHandled' };
  }
  const read = await readService(
    `https://itunes.apple.com/lookup?id=${song.id}&entity=song&country=${song.country}`,
    AnswerSchema,
    signal,
  );
  if (!read.ok) {
    return read.error;
  }
  const track = firstTrack(read.value.results);
  return track === null
    ? { kind: 'failed', reason: 'notFound' }
    : { kind: 'found', guess: guess(track, url) };
}

/** Apple's place in the chain. */
export const itunesLookup: Lookup = {
  name: 'itunes',
  handles: (url) => itunesTrack(url) !== null,
  lookUp,
};
