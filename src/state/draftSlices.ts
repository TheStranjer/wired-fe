/**
 * The part of the app state that holds what is typed in a window but not yet
 * sent, by window id, and how it starts. ./draftActions moves it along.
 */

import { type ComposerSlice, initialComposers } from './composerDrafts';
import type { ScrobbleForm } from './scrobbleForm';

/** The per-window drafts of the app state: the composers' (./composerDrafts) and the scrobble forms. */
export type DraftSlices = ComposerSlice & {
  /** The scrobble windows' forms, by window id (./scrobbleForm). */
  readonly scrobbles: ReadonlyMap<string, ScrobbleForm>;
};

/** No drafts at all: how a session starts. */
export function emptyDrafts(): DraftSlices {
  return { ...initialComposers(), scrobbles: new Map<string, ScrobbleForm>() };
}
