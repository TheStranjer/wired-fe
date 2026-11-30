/**
 * The message of the line an encrypted event with no clear form yet becomes
 * (WFE-389): "Unable to decrypt this message", and the reason in plain words
 * when the library gave one. One whole sentence per reason, never joined
 * (decision 19).
 */
import type { MessageKey } from '../i18n/messages';
import type { UtdReason } from '../state/matrixTimelineTypes';

/** The catalog key of the words for each reason an event cannot be decrypted. */
export const UNDECRYPTABLE_KEYS: Readonly<Record<UtdReason, MessageKey>> = {
  waiting_key: 'views.matrix_line.undecryptable_waiting_key',
  before_join: 'views.matrix_line.undecryptable_before_join',
  untrusted_device: 'views.matrix_line.undecryptable_untrusted_device',
  other: 'views.matrix_line.undecryptable_other',
};
