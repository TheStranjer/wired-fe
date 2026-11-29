/**
 * What a cancelled verification says (WFE-399): the spec's cancel codes
 * (`m.user`, `m.timeout`, `m.mismatched_sas`...) in words, in the language in
 * use. A code the spec does not list is named in a general sentence.
 */

import type { MessageKey, Translate } from '../../i18n/messages';

/** The message of each cancel code of the spec. */
const REASONS: Readonly<Record<string, MessageKey | undefined>> = {
  'm.accepted': 'features.verification.reason_accepted',
  'm.invalid_message': 'features.verification.reason_invalid_message',
  'm.key_mismatch': 'features.verification.reason_key_mismatch',
  'm.mismatched_commitment': 'features.verification.reason_mismatched_commitment',
  'm.mismatched_sas': 'features.verification.reason_mismatched_sas',
  'm.timeout': 'features.verification.reason_timeout',
  'm.unexpected_message': 'features.verification.reason_unexpected_message',
  'm.unknown_method': 'features.verification.reason_unknown_method',
  'm.unknown_transaction': 'features.verification.reason_unknown_transaction',
  'm.user': 'features.verification.reason_user',
  'm.user_mismatch': 'features.verification.reason_user_mismatch',
};

/** The sentence for the cancel {@link code}, which is absent while the machine has not said. */
export function reasonText(t: Translate, code: string | undefined): string {
  const key = code === undefined ? undefined : REASONS[code];
  return key === undefined
    ? t('features.verification.reason_unknown', { code: code ?? '' })
    : t(key);
}
