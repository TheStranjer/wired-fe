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

/** The action types of {@link DraftAction}, every one of them by name. */
const DRAFT_ACTION_TYPES: Record<DraftAction['type'], true> = {
  composerEdit: true,
  composerAppend: true,
  composerMediaAdd: true,
  composerMediaPatch: true,
  composerMediaRemove: true,
  composerMediaClear: true,
  scrobbleEdit: true,
};

/** Whether this action belongs to the drafts. */
export function isDraftAction(action: { readonly type: string }): action is DraftAction {
  return Object.hasOwn(DRAFT_ACTION_TYPES, action.type);
}

/** The transition of one {@link DraftAction}. */
export function draftReducer(state: AppState, action: DraftAction): AppState {
  switch (action.type) {
    case 'composerEdit':
    case 'composerAppend':
      return composerReducer(state, action);
    case 'scrobbleEdit':
      return scrobbleReducer(state, action);
    case 'composerMediaAdd':
    case 'composerMediaPatch':
    case 'composerMediaRemove':
    case 'composerMediaClear':
      return composerMediaReducer(state, action);
  }
}
