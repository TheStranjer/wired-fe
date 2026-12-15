/**
 * Pleroma's admin config endpoints for Connected (decision 29): `GET` reads
 * every whitelisted key with its effective value (scope `admin:read`), and
 * `POST` merges the subkeys it is given (scope `admin:write`), so one subkey
 * is sent per change.
 */
import { type Result, err, ok } from '../../lib/result';
import { rangeRefusal } from '../adminConfigRange';
import {
  type AdminConnectedConfig,
  type SettingValue,
  fromConfigs,
  tupleEntry,
} from '../adminConfigWire';
import type { ApiError } from '../errors';
import { AdminConfigSchema } from '../schemas/adminConfig';
import { type ApiSession, sessionRequestData } from '../session';

/** The one path both calls use. */
const PATH = '/api/v1/pleroma/admin/config';

/** How the server starts the message refusing a pair outside its whitelist. */
const NOT_ALLOWED = 'Config not allowed';

/** Why an admin config call failed: a refused value, an unknown key, or any other failure. */
export type AdminConfigError =
  | ApiError
  | { readonly kind: 'refused'; readonly message: string }
  | { readonly kind: 'notAllowed' };

/** One subkey to set, and its new value. */
type Change = {
  readonly key: ':connected' | ':peer_crawl';
  readonly subkey: string;
  readonly value: SettingValue;
};

/** Sorts an HTTP refusal of the config apart from every other failure. */
function classify(error: ApiError): AdminConfigError {
  if (error.kind !== 'http') {
    return error;
  }
  if (error.status === 400 && error.message.startsWith(NOT_ALLOWED)) {
    return { kind: 'notAllowed' };
  }
  if (error.status === 400 || error.status === 422) {
    return { kind: 'refused', message: error.message };
  }
  return error;
}

/** The Connected settings of {@link session}'s instance. */
export async function getConnectedAdmin(
  session: ApiSession,
): Promise<Result<AdminConnectedConfig, AdminConfigError>> {
  const answer = await sessionRequestData(session, { path: PATH, schema: AdminConfigSchema });
  return answer.ok
    ? ok(fromConfigs(answer.value.configs, answer.value.need_reboot))
    : err(classify(answer.error));
}

/** Sets one subkey of `:wired` {@link Change.key} and answers the new state of both keys. */
export async function setConnectedAdmin(
  session: ApiSession,
  { key, subkey, value }: Change,
): Promise<Result<AdminConnectedConfig, AdminConfigError>> {
  const message = rangeRefusal(subkey, value);
  if (message !== null) {
    return err({ kind: 'refused', message });
  }
  const posted = await sessionRequestData(session, {
    path: PATH,
    method: 'POST',
    json: { configs: [tupleEntry(key, subkey, value)] },
    schema: AdminConfigSchema,
  });
  // The answer holds only the changed entry, so both are read again.
  return posted.ok ? getConnectedAdmin(session) : err(classify(posted.error));
}
