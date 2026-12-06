/**
 * The recipients of a reply composer (WFE-478): the "To: …" line under the
 * answered post and, while its window's list is open, the list of recipients
 * (./RecipientList). The line shows where the reply has recipients to choose
 * from, and where the account's server takes none and the text carries them.
 * Clicking it runs `/recipients` — so a click, the command and its hotkey
 * stay one path (decision 6), and the refusal for a server without explicit
 * addressing is the command's. Ticking a box edits the draft's recipients;
 * closing the list, or the window going away with it open, clears its state.
 */

import { type JSX, useEffect } from 'react';
import { createPortal } from 'react-dom';

import { RecipientList } from './RecipientList';
import { RecipientsLine } from './RecipientsLine';
import { printAction } from '../../state/appState';
import type { ComposerFields } from '../../state/draft';
import type { Recipients } from '../../state/recipients';
import { toggledRecipient } from '../../state/recipientToggle';
import { sessionHasFeature } from '../../state/selectors';
import { useAppDispatch, useAppState } from '../../state/StateContext';
import { useLineRunner } from '../../views/LineRunnerContext';

/** The open list of window {@link windowId}, outside the pane so it covers the page, which closes itself when it goes away. */
function OpenList(props: {
  readonly windowId: string;
  readonly recipients: Recipients;
}): JSX.Element {
  const { windowId, recipients } = props;
  const dispatch = useAppDispatch();
  const close = (): void => {
    dispatch({ type: 'recipientList', windowId, open: false });
  };
  useEffect(
    () => () => {
      dispatch({ type: 'recipientList', windowId, open: false });
    },
    [dispatch, windowId],
  );
  return createPortal(
    <RecipientList
      onClose={close}
      onToggle={(acct) => {
        dispatch({
          type: 'composerEdit',
          windowId,
          patch: { recipients: toggledRecipient(recipients, acct) },
        });
      }}
      recipients={recipients}
    />,
    document.body,
  );
}

/** Ask the command line for window {@link windowId}'s recipients; its refusal is raised in that window. */
function useAskRecipients(windowId: string): () => void {
  const dispatch = useAppDispatch();
  const run = useLineRunner();
  return () => {
    dispatch({ type: 'windows', action: { type: 'activate', id: windowId } });
    void (async () => {
      // Let the app render the activation, so the line runs against it.
      await Promise.resolve();
      const outcome = await run(['/recipients']);
      if (!outcome.ok) {
        dispatch(printAction(windowId, 'error', outcome.message));
      }
    })();
  };
}

/** The window and draft whose recipients are shown. */
type ComposerRecipientsProps = {
  readonly windowId: string;
  readonly accountKey: string | null;
  readonly fields: ComposerFields;
};

/** The line, and the list when its window's is open; nothing where the reply has no recipients and the text carries none either. */
export function ComposerRecipients(props: ComposerRecipientsProps): JSX.Element | null {
  const { windowId, accountKey, fields } = props;
  const { recipients } = fields;
  const state = useAppState();
  const ask = useAskRecipients(windowId);
  const inText = !sessionHasFeature(state, accountKey, 'explicitAddressing');
  const choices = recipients !== undefined && recipients.all.length > 0 ? recipients : null;
  if (!inText && choices === null) {
    return null;
  }
  const listed = state.recipientList === windowId ? choices : null;
  return (
    <>
      <RecipientsLine inText={inText} onActivate={ask} recipients={choices} />
      {listed === null ? null : <OpenList recipients={listed} windowId={windowId} />}
    </>
  );
}
