/**
 * The scrobble windows' forms as pure state (decision 23): what each holds in
 * its fields, whether its send is in flight, the last refusal and the link's
 * lookup (./scrobbleLookup). A pane is
 * persistent, so what is typed must outlive the component, and `/scrobble
 * <url>` fills a window from outside. The forms sit in `AppState.scrobbles` by
 * window id; a closed window's form is dropped (./composerActions).
 */

import type { AppState } from './appState';
import { type LookupState, lookedUpPatch } from './scrobbleLookup';
import type { Visibility } from '../api/schemas/status';
import type { GapField, LookupResult } from '../api/trackLookup/chain';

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
  /** The fields holding the user's own text, which no lookup overwrites; absent is none. */
  readonly typed?: ReadonlySet<keyof TrackText>;
  /** The fields still holding what MusicBrainz guessed, to be checked; absent is none. */
  readonly fromMusicBrainz?: ReadonlySet<GapField>;
  /** Where the link's lookup stands; absent is idle. */
  readonly lookup?: LookupState;
  /** Whether the form is to look its link up as soon as it shows. */
  readonly asked?: boolean;
};

/** One thing that can happen to a scrobble window's form. */
export type ScrobbleAction =
  | {
      readonly type: 'scrobbleEdit';
      readonly windowId: string;
      readonly patch: Partial<ScrobbleForm>;
    }
  | {
      readonly type: 'scrobbleLookedUp';
      readonly windowId: string;
      /** The lookup that ended; only the one still running is listened to. */
      readonly request: AbortController;
      readonly result: LookupResult;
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

/** What {@link action} changes of {@link form}; null for the answer to a lookup it no longer awaits. */
function patchOf(form: ScrobbleForm, action: ScrobbleAction): Partial<ScrobbleForm> | null {
  if (action.type === 'scrobbleEdit') {
    return action.patch;
  }
  const awaited = form.lookup?.kind === 'running' && form.lookup.request === action.request;
  return awaited ? lookedUpPatch(form, action.result) : null;
}

/** Move the forms along by one action; the same state when the window is not a scrobble one. */
export function scrobbleReducer(state: AppState, action: ScrobbleAction): AppState {
  const win = state.windows.windows.find((candidate) => candidate.id === action.windowId);
  if (win?.ref.kind !== 'scrobble') {
    return state;
  }
  const form = scrobbleForm(state, action.windowId);
  const patch = patchOf(form, action);
  if (patch === null) {
    return state;
  }
  const scrobbles = new Map(state.scrobbles).set(action.windowId, { ...form, ...patch });
  return { ...state, scrobbles };
}
