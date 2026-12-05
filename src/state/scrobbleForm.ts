/**
 * The scrobble windows' forms as pure state (decision 23): what each holds in
 * its fields, whether its send is in flight and the last refusal. A pane is
 * persistent, so what is typed must outlive the component, and `/scrobble
 * <url>` fills a window from outside. The forms sit in `AppState.scrobbles` by
 * window id; a closed window's form is dropped (./composerActions).
 */

import type { AppState } from './appState';
import type { Visibility } from '../api/schemas/status';

/** Who may see a listen: every audience but `local`, which a listen cannot have. */
export type ScrobbleAudience = Exclude<Visibility, 'local'>;

/** The typed fields of one track, as typed. */
export type TrackText = {
  readonly link: string;
  readonly title: string;
  readonly artist: string;
  readonly album: string;
  readonly length: string;
};

/** One scrobble window's form. */
export type ScrobbleForm = TrackText & {
  /** The chosen audience; absent follows the reader's default. */
  readonly visibility?: ScrobbleAudience;
  readonly sending: boolean;
  /** Why the last send failed; null when it did not. */
  readonly error: string | null;
};

/** One thing that can happen to a scrobble window's form. */
export type ScrobbleAction = {
  readonly type: 'scrobbleEdit';
  readonly windowId: string;
  readonly patch: Partial<ScrobbleForm>;
};

/** The track fields with nothing typed. */
export const EMPTY_TRACK: TrackText = { link: '', title: '', artist: '', album: '', length: '' };

/** The form of a window nothing has touched. */
const EMPTY_FORM: ScrobbleForm = { ...EMPTY_TRACK, sending: false, error: null };

/** The form of window {@link windowId}; an empty one when nothing was typed. */
export function scrobbleForm(state: AppState, windowId: string): ScrobbleForm {
  return state.scrobbles.get(windowId) ?? EMPTY_FORM;
}

/** The audience a listen takes from {@link visibility}: `local` becomes `public`. */
export function scrobbleAudience(visibility: Visibility): ScrobbleAudience {
  return visibility === 'local' ? 'public' : visibility;
}

/** Move the forms along by one action; the same state when the window is not a scrobble one. */
export function scrobbleReducer(state: AppState, action: ScrobbleAction): AppState {
  const win = state.windows.windows.find((candidate) => candidate.id === action.windowId);
  if (win?.ref.kind !== 'scrobble') {
    return state;
  }
  const form = { ...scrobbleForm(state, action.windowId), ...action.patch };
  return { ...state, scrobbles: new Map(state.scrobbles).set(action.windowId, form) };
}
