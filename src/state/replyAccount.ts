/**
 * A reply composer whose posting account changes (WFE-477): the recipients and
 * the written-in handles depend on the account's server and on who answers, so
 * the reply fields are built again for the new account. Text the reader
 * changed is theirs and stays; the prefill is swapped. Pure.
 */

import type { AppState } from './appState';
import type { ComposerFields } from './draft';
import { replierFor } from './replier';
import { replyFields } from './replyDraft';

/** The accounts a posting-account change moves between. */
type Switch = { readonly from: string | null; readonly to: string };

/**
 * The patch that makes {@link fields}, a reply composer, answer as the
 * {@link keys}.to account instead of {@link keys}.from: the recipients, and the
 * text too while it still is the prefill of the old account. Null for a
 * composer that answers nothing.
 */
export function reboundReply(
  state: AppState,
  fields: ComposerFields,
  keys: Switch,
): Partial<ComposerFields> | null {
  const { inReplyTo, memory } = fields;
  if (inReplyTo === undefined) {
    return null;
  }
  const { status, accountKey } = inReplyTo;
  const { defaultVisibility } = state.settings;
  const prefill = (key: string | null): ReturnType<typeof replyFields> =>
    replyFields(status, { ...replierFor(state, key), accountKey, defaultVisibility });
  const { text, recipients } = prefill(keys.to);
  const swapped = fields.text === prefill(keys.from).text;
  const change = swapped ? { text, recipients } : { recipients };
  const opened =
    memory === undefined ? {} : { memory: { ...memory, opened: { ...memory.opened, ...change } } };
  return { ...change, ...opened };
}
