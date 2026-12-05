/**
 * The actions on the per-window drafts (./draftSlices): the composers' text
 * and attachments and the scrobble forms, each handed to its own reducer.
 * ./reducer takes them as one group.
 */

import type { AppState } from './appState';
import { type ComposerAction, composerReducer } from './composerActions';
import { type ComposerMediaAction, composerMediaReducer } from './composerMedia';
import { type ScrobbleAction, scrobbleReducer } from './scrobbleForm';

/** One thing that can happen to a draft. */
export type DraftAction = ComposerAction | ComposerMediaAction | ScrobbleAction;

/** The action types the composer media reducer owns, every one of them by name. */
const MEDIA_ACTION_TYPES: Record<ComposerMediaAction['type'], true> = {
  composerMediaAdd: true,
  composerMediaPatch: true,
  composerMediaRemove: true,
  composerMediaClear: true,
};

/** The action types of {@link DraftAction}, every one of them by name. */
const DRAFT_ACTION_TYPES: Record<DraftAction['type'], true> = {
  ...MEDIA_ACTION_TYPES,
  composerEdit: true,
  composerAppend: true,
  composerOpened: true,
  composerDiscard: true,
  composerSent: true,
  draftsKept: true,
  scrobbleEdit: true,
  scrobbleLookedUp: true,
};

/** Whether this action belongs to the drafts. */
export function isDraftAction(action: { readonly type: string }): action is DraftAction {
  return Object.hasOwn(DRAFT_ACTION_TYPES, action.type);
}

/** Whether this draft action is about attachments. */
function isMediaAction(action: DraftAction): action is ComposerMediaAction {
  return Object.hasOwn(MEDIA_ACTION_TYPES, action.type);
}

/** The transition of one {@link DraftAction}. */
export function draftReducer(state: AppState, action: DraftAction): AppState {
  if (action.type === 'scrobbleEdit' || action.type === 'scrobbleLookedUp') {
    return scrobbleReducer(state, action);
  }
  return isMediaAction(action)
    ? composerMediaReducer(state, action)
    : composerReducer(state, action);
}
