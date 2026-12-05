/**
 * Cleaning the noisy titles and channel names that music services return,
 * before they fill the scrobble form (decision 10). A port of Wired Droid's
 * `TitleCleaner`. Pure helpers only, no I/O.
 */

/** Upload tags in brackets or parentheses: "(Official Music Video)", "[HD]". */
const UPLOAD_TAG =
  /\s*[([](?:official\s+)?(?:music\s+|lyric\s+)?(?:video|audio|visuali[sz]er|lyrics?|hd|hq|4k|mv|m\/v|explicit)(?:\s+video)?[)\]]/giu;

/** A trailing `|`, `//` or `｜` tail that talks about the upload. */
const UPLOAD_TAIL = /\s*(?:\||\/\/|｜).*(?:official|video|audio|lyrics).*$/iu;

/** A trailing remaster note: " - Remastered 2011", "(4K Remaster)". */
const REMASTER_SUFFIX =
  /\s*(?:-\s*|[([])\s*(?:(?:\d{4}|4k|hd)\s+)?remaster(?:ed)?(?:\s+\d{4})?(?:\s+version)?[)\]]?\s*$/iu;

/** Quotes wrapping the whole title; the capture is what they hold. */
const WRAPPING_QUOTES = /^["“”'‘’](.+)["“”'‘’]$/u;

/** What divides artist from title. The leftmost match wins, then list order. */
const ARTIST_SEPARATOR = / - | – | — | -- /u;

/** What a channel name carries beyond the artist's own name. */
const CHANNEL_SUFFIX = /(?:\s+-\s+Topic|VEVO|\s+Official(?:\s+Channel)?)$/u;

/** {@link raw} without upload noise, spare whitespace or wrapping quotes. */
export function cleanTitle(raw: string): string {
  const title = raw
    .replace(UPLOAD_TAG, '')
    .replace(UPLOAD_TAIL, '')
    .replace(REMASTER_SUFFIX, '')
    .replace(/\s+/gu, ' ')
    .trim();
  const quoted = WRAPPING_QUOTES.exec(title)?.[1];
  return quoted === undefined ? title : quoted.trim();
}

/**
 * Split an "Artist - Song" title at its first separator, cleaning both sides.
 * Null when there is no separator or either side is empty once cleaned.
 */
export function splitArtist(raw: string): { artist: string; title: string } | null {
  const separator = ARTIST_SEPARATOR.exec(raw);
  if (separator === null) {
    return null;
  }
  const artist = cleanTitle(raw.slice(0, separator.index));
  const title = cleanTitle(raw.slice(separator.index + separator[0].length));
  return artist === '' || title === '' ? null : { artist, title };
}

/** The artist's name from a channel name: "Daft Punk - Topic" is "Daft Punk". */
export function cleanChannel(raw: string): string {
  return raw.trim().replace(CHANNEL_SUFFIX, '').trim();
}
