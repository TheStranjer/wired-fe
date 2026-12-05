/**
 * The restored-draft line of a composer window (WFE-465): shown while the
 * composer holds a restored draft. Discard puts the composer back to what it
 * was opened with and deletes the draft.
 */

import type { JSX } from 'react';

import { composerFields } from '../../state/composerActions';
import { composerMediaOf } from '../../state/composerMedia';
import { composerTarget, draftContext } from '../../state/drafts';
import { useAppDispatch, useAppState } from '../../state/StateContext';
import { useDraftShelf } from '../../views/DraftShelfContext';
import { RestoredNote } from '../../views/RestoredNote';

/** The line of composer window {@link windowId}, posting as {@link accountKey}; or nothing. */
export function ComposerDraftNote(props: {
  readonly windowId: string;
  readonly accountKey: string | null;
}): JSX.Element | null {
  const { windowId, accountKey } = props;
  const state = useAppState();
  const dispatch = useAppDispatch();
  const shelf = useDraftShelf();
  const fields = composerFields(state, windowId);
  const restored = fields.memory?.restored ?? null;
  if (restored === null) {
    return null;
  }
  return (
    <RestoredNote
      mediaLost={restored.hadMedia && composerMediaOf(state, windowId).length === 0}
      onDiscard={() => {
        shelf.remove(accountKey, draftContext(composerTarget(fields)));
        dispatch({ type: 'composerDiscard', windowId });
      }}
    />
  );
}
