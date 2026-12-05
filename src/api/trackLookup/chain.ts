/**
 * The track lookup chain (decisions 10 and 23): a pasted link is offered to
 * each service that handles it, in priority order, until one finds the track.
 */

import type { TrackGuess } from '../../lib/trackGuess';

/** Why a service gave no track. */
export type LookupFailure = 'network' | 'notFound' | 'unreadable';

/** A form field another database may fill when the service left it out. */
export type GapField = 'album' | 'length';

/** How a lookup ended. */
export type LookupResult =
  | {
      readonly kind: 'found';
      readonly guess: TrackGuess;
      /** The gaps of {@link guess} that MusicBrainz filled (./musicbrainz). */
      readonly fromMusicBrainz?: readonly GapField[];
    }
  | { readonly kind: 'notHandled' }
  | { readonly kind: 'failed'; readonly reason: LookupFailure };

/** One service's lookup. */
export type Lookup = {
  readonly name: string;
  /** Whether the link is one of this service's. Pure. */
  readonly handles: (url: URL) => boolean;
  readonly lookUp: (url: URL, signal: AbortSignal) => Promise<LookupResult>;
};

/** How a link that may be looked up starts. */
const WEB_ADDRESS = /^https?:\/\/[^/?#]/u;

/** {@link text} as a web address, or null. */
function webAddress(text: string): URL | null {
  return WEB_ADDRESS.test(text) && URL.canParse(text) ? new URL(text) : null;
}

/**
 * Look {@link text} up with those of {@link lookups} (in priority order) that
 * handle it: the first track found wins, else the last failure; `notHandled`
 * when it is no web address or none handles it.
 */
export async function lookUpTrack(
  text: string,
  lookups: readonly Lookup[],
  signal: AbortSignal,
): Promise<LookupResult> {
  const url = webAddress(text.trim());
  let last: LookupResult = { kind: 'notHandled' };
  if (url === null) {
    return last;
  }
  for (const lookup of lookups.filter((candidate) => candidate.handles(url))) {
    const result = await lookup.lookUp(url, signal);
    if (result.kind === 'found') {
      return result;
    }
    if (result.kind === 'failed') {
      last = result;
    }
  }
  return last;
}
