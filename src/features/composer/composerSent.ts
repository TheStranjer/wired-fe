/**
 * What a successful send leaves behind in the composer (decision 13): a reply,
 * quote or edit composer closes — its post is up or scheduled — and says so in
 * the status window; any other clears its fields and attachments and confirms
 * in its own scrollback. A scheduled post (decision 25) is confirmed with its
 * time, not as posted.
 */

import type { CreatedStatus } from '../../api/schemas/scheduledStatus';
import type { Status } from '../../api/schemas/status';
import { t } from '../../i18n/translate';
import { type AppState, printAction } from '../../state/appState';
import type { ComposerFields } from '../../state/draft';
import { editedNote } from '../../state/editPost';
import { scheduledNote } from '../../state/schedule';
import type { Dispatch } from '../../state/StateContext';
import { STATUS_WINDOW_ID } from '../../windows/model';

/** The composer window that sent, the fields it sent from and the app state it sent in. */
export type SentWindow = {
  readonly windowId: string;
  readonly fields: ComposerFields;
  readonly state: AppState;
};

/** The line a bound composer leaves in the status window once its post is up; null for a plain one. */
function closingNote(origin: SentWindow, created: Status): string | null {
  const { fields, state } = origin;
  if (fields.inReplyTo !== undefined) {
    return t('features.composer.replied', { author: created.account.acct });
  }
  if (fields.editing !== undefined) {
    return editedNote(state, fields.editing.status);
  }
  return fields.quoteOf === undefined
    ? null
    : t('features.composer.quoted', { author: fields.quoteOf.status.account.acct });
}

/** Where the confirmation goes, what it says, and whether the composer is done with. */
function confirmation(
  origin: SentWindow,
  created: CreatedStatus,
): { readonly closes: boolean; readonly text: string } {
  const { fields, state } = origin;
  if (created.kind === 'scheduled') {
    const closes = fields.inReplyTo !== undefined || fields.quoteOf !== undefined;
    const { scheduled_at: at } = created.scheduled;
    return { closes, text: scheduledNote(at, state.settings.clockFormat) };
  }
  const note = closingNote(origin, created.status);
  const author = created.status.account.acct;
  return note === null
    ? { closes: false, text: t('features.composer.posted_as', { author }) }
    : { closes: true, text: note };
}

/** Close or clear the composer that sent, and confirm what happened. */
export function sent(dispatch: Dispatch, origin: SentWindow, created: CreatedStatus): void {
  const { windowId } = origin;
  const { closes, text } = confirmation(origin, created);
  if (closes) {
    dispatch({ type: 'windows', action: { type: 'close', id: windowId } });
    dispatch(printAction(STATUS_WINDOW_ID, 'info', text));
    return;
  }
  dispatch({
    type: 'composerEdit',
    windowId,
    patch: {
      text: '',
      spoiler: '',
      poll: undefined,
      mediaIds: undefined,
      scheduleAt: undefined,
    },
  });
  dispatch({ type: 'composerMediaClear', windowId });
  dispatch(printAction(windowId, 'info', text));
}
