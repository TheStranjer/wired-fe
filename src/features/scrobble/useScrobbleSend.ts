/**
 * Sending a scrobble window's form (decision 23): the listen goes out as the
 * window's account. A success prints what is now playing in the window and
 * clears the track, keeping the window for the next one; a failure keeps the
 * fields and is shown under the form.
 */

import type { StoredAccount } from '../../accounts/accountStore';
import type { ScrobbleDraft } from '../../api/endpoints/scrobbles';
import { printAction } from '../../state/appState';
import { useRefreshDeps } from '../../state/RefreshContext';
import { type RefreshDeps, withFreshToken } from '../../state/refreshSession';
import { canSend, listenDraft } from '../../state/scrobbleDraft';
import {
  EMPTY_TRACK,
  type ScrobbleForm,
  scrobbleAudience,
  scrobbleForm,
} from '../../state/scrobbleForm';
import { IDLE } from '../../state/scrobbleLookup';
import { listenCall, listenRefused, nowPlaying } from '../../state/scrobblePost';
import { useAppState } from '../../state/StateContext';
import { createSessionStore } from '../../storage/store';

/** The window that sends and the account it sends as. */
type Sender = { readonly windowId: string; readonly account: StoredAccount };

/** Posts {@link draft} for {@link sender} and moves its form along. */
async function submit(deps: RefreshDeps, sender: Sender, draft: ScrobbleDraft): Promise<void> {
  const { windowId, account } = sender;
  const edit = (patch: Partial<ScrobbleForm>): void => {
    deps.dispatch({ type: 'scrobbleEdit', windowId, patch });
  };
  edit({ sending: true, error: null });
  const posted = await withFreshToken(deps, account.key, listenCall(draft));
  if (!posted.ok) {
    const refusal = {
      state: deps.getState(),
      dispatch: deps.dispatch,
      profiles: createSessionStore('profiles'),
    };
    edit({ sending: false, error: listenRefused(refusal, account.origin, posted.error) });
    return;
  }
  // A fresh track: nothing in it is the user's, and a late lookup is not for it.
  const unmarked = { typed: new Set<never>(), fromMusicBrainz: new Set<never>() };
  edit({ ...EMPTY_TRACK, ...unmarked, sending: false, lookup: IDLE });
  deps.dispatch(printAction(windowId, 'info', nowPlaying(draft)));
}

/** The send of window {@link windowId}'s form as {@link account}; nothing while it may not be sent. */
export function useScrobbleSend(windowId: string, account: StoredAccount): () => void {
  const state = useAppState();
  const deps = useRefreshDeps();
  const form = scrobbleForm(state, windowId);
  const visibility = form.visibility ?? scrobbleAudience(state.settings.defaultVisibility);
  return () => {
    if (canSend(form)) {
      void submit(deps, { windowId, account }, listenDraft(form, visibility));
    }
  };
}
