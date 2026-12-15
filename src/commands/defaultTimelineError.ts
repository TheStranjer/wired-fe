/**
 * Why `/default` could not read or save the timeline (decision 28), in the
 * words that follow its failure: the settings store's typed refusals each have
 * their own, and a plain API failure says what {@link describeApiError} shows.
 */
import type { SettingsStoreError } from '../api/endpoints/settingsStore';
import { describeApiError } from '../api/errors';
import { t } from '../i18n/translate';

/** The reason {@link error} stopped `/default`. */
export function describeDefaultError(error: SettingsStoreError): string {
  if (error.kind === 'forbidden') {
    return t('commands.defs.default.forbidden');
  }
  if (error.kind === 'tooLarge') {
    return t('commands.defs.default.too_large');
  }
  if (error.kind === 'unsupported') {
    return t('commands.defs.default.unsupported');
  }
  return describeApiError(error);
}
