/**
 * Looking a scrobble form's link up (decisions 10 and 23): one lookup per
 * window, a new one aborting the last, and the one `/scrobble <url>` asks for
 * run as soon as the form shows.
 */

import { useCallback, useEffect, useRef } from 'react';

import { lookUpTrack } from '../../api/trackLookup/chain';
import { TRACK_LOOKUPS } from '../../api/trackLookup/lookups';
import { completeFromMusicBrainz } from '../../api/trackLookup/musicbrainz';
import { scrobbleForm } from '../../state/scrobbleForm';
import { startedPatch } from '../../state/scrobbleLookup';
import { useAppDispatch, useAppState } from '../../state/StateContext';

/** The lookup of window {@link windowId}'s link. */
export function useTrackLookup(windowId: string): () => void {
  const form = scrobbleForm(useAppState(), windowId);
  const dispatch = useAppDispatch();
  const lookUp = useCallback((): void => {
    if (form.lookup?.kind === 'running') {
      form.lookup.request.abort();
    }
    const request = new AbortController();
    dispatch({ type: 'scrobbleEdit', windowId, patch: startedPatch(form, request) });
    void lookUpTrack(form.link, TRACK_LOOKUPS, request.signal)
      .then(async (found) => completeFromMusicBrainz(found, request.signal))
      .then((result) => {
        dispatch({ type: 'scrobbleLookedUp', windowId, request, result });
      });
  }, [dispatch, windowId, form]);
  const asked = form.asked === true;
  // Remembers an ask already run, so a repeated effect does not run it twice.
  const ranRef = useRef(false);
  useEffect(() => {
    if (asked && !ranRef.current) {
      lookUp();
    }
    ranRef.current = asked;
  }, [asked, lookUp]);
  return lookUp;
}
