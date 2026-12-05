/**
 * The track lookup of a scrobble form as pure state (decision 23): where it
 * stands, which fields hold the user's own text, and what an answer fills in.
 * A lookup never overwrites what was typed.
 */

import type { ScrobbleForm, TrackText } from './scrobbleForm';
import type { LookupFailure, LookupResult } from '../api/trackLookup/chain';
import type { TrackGuess } from '../lib/trackGuess';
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

/** The user typing {@link value} into field {@link name}; the artist's own text needs no checking. */
export function typedPatch(
  form: ScrobbleForm,
  name: keyof TrackText,
  value: string,
): Partial<ScrobbleForm> {
  const { lookup } = form;
  const patch: Partial<ScrobbleForm> = { [name]: value, typed: new Set(form.typed).add(name) };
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

/** {@link guess} written into every field the user has not typed in. */
function filledPatch(form: ScrobbleForm, guess: TrackGuess): Partial<ScrobbleForm> {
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
  return { ...filled, lookup: { kind: 'filled', source: guess.source, artistGuessed } };
}

/** What the end of a lookup does to {@link form}. */
export function lookedUpPatch(form: ScrobbleForm, result: LookupResult): Partial<ScrobbleForm> {
  switch (result.kind) {
    case 'found':
      return filledPatch(form, result.guess);
    case 'notHandled':
      return { lookup: { kind: 'notHandled' } };
    case 'failed':
      return { lookup: { kind: 'failed', reason: result.reason } };
  }
}
