/**
 * The part of the app state that holds what is typed in a window but not yet
 * sent, by window id, and how it starts. ./draftActions moves it along.
 */

import type { ComposerFields, ComposerMedia } from './draft';
import type { ScrobbleForm } from './scrobbleForm';

/** The per-window drafts of the app state. */
export type DraftSlices = {
  /** The pane composers' drafts, by window id (./composerActions). */
  readonly composers: ReadonlyMap<string, ComposerFields>;
  /** The pane composers' attachments, by window id (./composerMedia). */
  readonly composerMedia: ReadonlyMap<string, readonly ComposerMedia[]>;
  /** The scrobble windows' forms, by window id (./scrobbleForm). */
  readonly scrobbles: ReadonlyMap<string, ScrobbleForm>;
};

/** No drafts at all: how a session starts. */
export function emptyDrafts(): DraftSlices {
  return {
    composers: new Map<string, ComposerFields>(),
    composerMedia: new Map<string, readonly ComposerMedia[]>(),
    scrobbles: new Map<string, ScrobbleForm>(),
  };
}
