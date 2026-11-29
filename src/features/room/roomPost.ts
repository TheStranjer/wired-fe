/**
 * What saying something in a room window means for now (WFE-367): nothing is
 * sent yet. The hook point is the one every postable kind has (`onPost`); it
 * prints one info line into the window saying so, and posts nothing.
 */

import { t } from '../../i18n/translate';
import { printAction } from '../../state/appState';
import type { Draft } from '../../state/draft';
import type { PostContext } from '../../state/windowKind';
import type { WindowState } from '../../windows/model';

/** Prints "sending is not available yet" into {@link win}; resolves to null, as a post that went through does. */
export async function postToRoom(
  _draft: Draft,
  win: WindowState,
  context: PostContext,
): Promise<string | null> {
  context.dispatch(printAction(win.id, 'info', t('features.room.sending_unavailable')));
  return await Promise.resolve(null);
}
