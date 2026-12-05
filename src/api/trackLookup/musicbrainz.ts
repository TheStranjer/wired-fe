/**
 * Filling a found track's missing length and album from MusicBrainz (decisions
 * 10 and 23): one recording search by artist and title, at most one request a
 * second app-wide. Any failure leaves the lookup's answer as it was.
 */

import * as v from 'valibot';

import type { GapField, LookupResult } from './chain';
import { createRateGate } from './rateGate';
import { readService } from './readService';
import type { TrackGuess } from '../../lib/trackGuess';

/** The one gate every MusicBrainz request goes through. */
export const MUSIC_BRAINZ_GATE = createRateGate(1000);

/** The lowest search score that counts as the same recording. */
const MIN_SCORE = 90;

/** What Lucene reads as syntax, even inside quotes. */
const LUCENE_SPECIAL = /&&|\|\||[\\+\-!(){}[\]^"~*?:/]/gu;

/** The fields of a recording search the lookup knows. */
const SearchSchema = v.object({
  recordings: v.array(
    v.object({
      score: v.optional(v.number()),
      title: v.optional(v.string()),
      length: v.nullish(v.number()),
      'artist-credit': v.optional(v.array(v.object({ name: v.optional(v.string()) }))),
      releases: v.optional(
        v.array(v.object({ title: v.optional(v.string()), status: v.nullish(v.string()) })),
      ),
    }),
  ),
});

/** One recording of a search answer. */
type Recording = v.InferOutput<typeof SearchSchema>['recordings'][number];

/** {@link value} as a quoted Lucene phrase. */
function phrase(value: string): string {
  return `"${value.replace(LUCENE_SPECIAL, String.raw`\$&`)}"`;
}

/** The search that may complete {@link guess}; null when nothing is missing or to search by. */
function searchUrl(guess: TrackGuess): string | null {
  const { title, artist, album, lengthMs } = guess;
  const complete = album !== null && lengthMs !== null;
  if (complete || artist === null || artist.trim() === '' || title.trim() === '') {
    return null;
  }
  const query = `artist:${phrase(artist)} AND recording:${phrase(title)}`;
  const params = new URLSearchParams({ query, fmt: 'json', limit: '5' });
  return `https://musicbrainz.org/ws/2/recording?${params.toString()}`;
}

/** The length of {@link recording}, if it is a positive whole number. */
function lengthOf(recording: Recording): number | null {
  const length = recording.length ?? 0;
  return Number.isInteger(length) && length > 0 ? length : null;
}

/** The title of the first official release of {@link recording}, else of the first. */
function albumOf(recording: Recording): string | null {
  const releases = recording.releases ?? [];
  const release = releases.find((candidate) => candidate.status === 'Official') ?? releases[0];
  const title = release?.title ?? '';
  return title.trim() === '' ? null : title;
}

/** {@link guess} with its gaps filled from {@link recording}, and which those were. */
function completed(guess: TrackGuess, recording: Recording): LookupResult {
  const lengthMs = guess.lengthMs ?? lengthOf(recording);
  const album = guess.album ?? albumOf(recording);
  const fromMusicBrainz: GapField[] = [];
  if (album !== guess.album) {
    fromMusicBrainz.push('album');
  }
  if (lengthMs !== guess.lengthMs) {
    fromMusicBrainz.push('length');
  }
  return { kind: 'found', guess: { ...guess, album, lengthMs }, fromMusicBrainz };
}

/**
 * {@link result} with a found track's missing length and album filled from
 * MusicBrainz, where it knows them; otherwise {@link result} itself. Never
 * rejects, and sends nothing once {@link signal} has aborted.
 */
export async function completeFromMusicBrainz(
  result: LookupResult,
  signal: AbortSignal,
): Promise<LookupResult> {
  if (result.kind !== 'found') {
    return result;
  }
  const url = searchUrl(result.guess);
  if (url === null || !(await MUSIC_BRAINZ_GATE.turn(signal))) {
    return result;
  }
  const read = await readService(url, SearchSchema, signal);
  if (!read.ok) {
    return result;
  }
  const match = read.value.recordings.find((candidate) => (candidate.score ?? 0) >= MIN_SCORE);
  return match === undefined ? result : completed(result.guess, match);
}
