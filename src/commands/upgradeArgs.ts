/**
 * The arguments of `/upgrade` (WFE-413): an optional room version and an
 * optional `confirm`, as in `/upgrade`, `/upgrade confirm`, `/upgrade 11` and
 * `/upgrade 11 confirm`. Upgrading cannot be undone, so only a line that ends
 * in `confirm` goes through.
 */

import { t } from '../i18n/translate';
import { type Result, err, ok } from '../lib/result';

/** The word that lets an upgrade go through. */
const CONFIRM = 'confirm';

/** The version asked for (null for the server's default) and whether the user confirmed. */
export type UpgradeArgs = { readonly version: string | null; readonly confirmed: boolean };

/** {@link args} as an upgrade; refused with {@link usage} when it has more than a version and `confirm`. */
export function parseUpgradeArgs(args: string, usage: string): Result<UpgradeArgs, string> {
  const words = args
    .trim()
    .split(/\s+/u)
    .filter((word) => word !== '');
  const confirmed = words.at(-1)?.toLowerCase() === CONFIRM;
  const rest = confirmed ? words.slice(0, -1) : words;
  const [version] = rest;
  if (rest.length > 1) {
    return err(t('commands.usage', { usage }));
  }
  return ok({ version: version ?? null, confirmed });
}

/** The line that confirms an upgrade to {@link version}, as the user types it. */
export function confirmLine(version: string | null): string {
  return version === null ? `/upgrade ${CONFIRM}` : `/upgrade ${version} ${CONFIRM}`;
}
