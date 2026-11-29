/**
 * The one-off room events as lines: creation, encryption, the tombstone, join
 * rules and history visibility (`m.room.create`, `m.room.encryption`,
 * `m.room.tombstone`, `m.room.join_rules`, `m.room.history_visibility`).
 */
import { textField } from './stateFields';
import type { StateContent, StateHandler } from './stateTypes';
import { t } from '../../i18n/translate';

/** The room was created. */
export const createdText: StateHandler = ({ by }) => t('matrix.state_created', { by });

/** Encryption was switched on; a later event that only retunes it is no news. */
export const encryptionText: StateHandler = ({ prev }) =>
  textField(prev, 'algorithm') === undefined ? t('matrix.state_encrypted') : null;

/** The room that replaces this one, or undefined when the tombstone names none. */
export function replacementOf(content: StateContent): string | undefined {
  return textField(content, 'replacement_room');
}

/** The room was replaced, with the room to join when there is one. */
export const tombstoneText: StateHandler = ({ event }) => {
  const room = replacementOf(event.content);
  return room === undefined
    ? t('matrix.state_tombstone_gone')
    : t('matrix.state_tombstone', { room });
};

/** The join rule changed. */
export const joinRuleText: StateHandler = ({ event, prev, by }) => {
  const rule = textField(event.content, 'join_rule');
  return rule === undefined || rule === textField(prev, 'join_rule')
    ? null
    : t('matrix.state_join_rule', { by, rule });
};

/** The history visibility changed. */
export const historyText: StateHandler = ({ event, prev, by }) => {
  const visibility = textField(event.content, 'history_visibility');
  return visibility === undefined || visibility === textField(prev, 'history_visibility')
    ? null
    : t('matrix.state_history', { by, visibility });
};
