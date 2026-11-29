/**
 * The arguments of the Matrix moderation commands (WFE-373): a Matrix user id
 * (`@user:server`), then for `/kick` and `/ban` an optional reason that is
 * the rest of the line.
 */

import { t } from '../i18n/translate';
import { type Result, err, ok } from '../lib/result';

/** A Matrix user id: `@`, a localpart without `:` or `@`, `:`, a server name. */
const USER_ID = /^@[^\s:@]+:\S+$/u;

/** The user a command names, and the reason it was given. */
export type UserArgs = { readonly userId: string; readonly reason?: string };

/** What a command takes: how to call it, and whether a reason may follow the user. */
export type UserArgsSpec = { readonly usage: () => string; readonly reason: boolean };

/** {@link args} as a user id and a reason; refused with the usage when the line is not that shape. */
export function parseUserArgs(args: string, spec: UserArgsSpec): Result<UserArgs, string> {
  const trimmed = args.trim();
  const gap = trimmed.search(/\s/u);
  const word = gap === -1 ? trimmed : trimmed.slice(0, gap);
  const reason = gap === -1 ? '' : trimmed.slice(gap).trim();
  if (word === '' || (reason !== '' && !spec.reason)) {
    return err(t('commands.usage', { usage: spec.usage() }));
  }
  if (!USER_ID.test(word)) {
    return err(t('commands.room.bad_user', { word }));
  }
  return ok(reason === '' ? { userId: word } : { userId: word, reason });
}
