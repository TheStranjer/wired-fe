/**
 * The track lookup of a scrobble form as pure state (decision 23): where it
 * stands, which fields hold the user's own text, and what an answer fills in.
 * A lookup never overwrites what was typed.
 */

import type { ScrobbleForm, TrackText } from './scrobbleForm';
import type { GapField, LookupFailure, LookupResult } from '../api/trackLookup/chain';
import { formatLength } from '../lib/trackLength';

/** Where a form's lookup stands. */
export type LookupState =
  | { readonly kind: 'idle' }
  /** In flight; {@link request} cancels it and names its answer. */
  | { readonly kind: 'running'; readonly request: AbortController }
  | { readonly kind: 'filled'; readonly source: string; readonly artistGuessed: boolean }
  | { readonly kind: 'notHandled' }
  | { readonly kind: 'failed'; readonly reason: LookupFailure };

/** No lookup asked for yet. */
export const IDLE: LookupState = { kind: 'idle' };

/** Every track field. */
const FIELDS: readonly (keyof TrackText)[] = ['link', 'title', 'artist', 'album', 'length'];

/** Every field MusicBrainz may fill. */
const GAPS: readonly GapField[] = ['album', 'length'];

/** The marks of {@link form} without field {@link name}'s, when it has one. */
function unmarked(form: ScrobbleForm, name: keyof TrackText): Partial<ScrobbleForm> {
  const marks = form.fromMusicBrainz;
  const gap = GAPS.find((candidate) => candidate === name);
  if (gap === undefined || marks?.has(gap) !== true) {
    return {};
  }
  return { fromMusicBrainz: new Set([...marks].filter((mark) => mark !== gap)) };
}

/** The user typing {@link value} into field {@link name}; their own text needs no checking. */
export function typedPatch(
  form: ScrobbleForm,
  name: keyof TrackText,
  value: string,
): Partial<ScrobbleForm> {
  const { lookup } = form;
  const patch: Partial<ScrobbleForm> = {
    [name]: value,
    typed: new Set(form.typed).add(name),
    ...unmarked(form, name),
  };
  return name === 'artist' && lookup?.kind === 'filled'
    ? { ...patch, lookup: { ...lookup, artistGuessed: false } }
    : patch;
}

/** A lookup of the link starting; the link is its to rewrite unless typed in meanwhile. */
export function startedPatch(form: ScrobbleForm, request: AbortController): Partial<ScrobbleForm> {
  const typed = new Set(form.typed);
  typed.delete('link');
  return { lookup: { kind: 'running', request }, asked: false, typed };
}

/** The fields to mark as MusicBrainz's once {@link written} is in {@link form}. */
function marksAfter(
  form: ScrobbleForm,
  written: Partial<TrackText>,
  guessed: readonly GapField[],
): ReadonlySet<GapField> {
  return new Set(
    GAPS.filter((name) =>
      written[name] === undefined
        ? form.fromMusicBrainz?.has(name) === true
        : guessed.includes(name),
    ),
  );
}

/** The track found, written into every field the user has not typed in. */
function filledPatch(
  form: ScrobbleForm,
  { guess, fromMusicBrainz = [] }: Extract<LookupResult, { kind: 'found' }>,
): Partial<ScrobbleForm> {
  const found: Record<keyof TrackText, string | null> = {
    link: guess.externalLink,
    title: guess.title,
    artist: guess.artist,
    album: guess.album,
    length: guess.lengthMs === null ? null : formatLength(guess.lengthMs),
  };
  const filled: Partial<Record<keyof TrackText, string>> = {};
  for (const name of FIELDS) {
    const value = found[name];
    if (value !== null && form.typed?.has(name) !== true) {
      filled[name] = value;
    }
  }
  const artistGuessed = guess.artistGuessed && filled.artist !== undefined;
  return {
    ...filled,
    fromMusicBrainz: marksAfter(form, filled, fromMusicBrainz),
    lookup: { kind: 'filled', source: guess.source, artistGuessed },
  };
}

/** What the end of a lookup does to {@link form}. */
export function lookedUpPatch(form: ScrobbleForm, result: LookupResult): Partial<ScrobbleForm> {
  switch (result.kind) {
    case 'found':
      return filledPatch(form, result);
    case 'notHandled':
      return { lookup: { kind: 'notHandled' } };
    case 'failed':
      return { lookup: { kind: 'failed', reason: result.reason } };
  }
}
