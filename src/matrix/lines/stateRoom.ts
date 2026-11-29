/**
 * The room's name, topic, avatar and addresses as lines (`m.room.name`,
 * `m.room.topic`, `m.room.avatar`, `m.room.canonical_alias`), each as set,
 * changed or removed, from the content before (`prev`) and after.
 */
import { textField, textList } from './stateFields';
import type { StateContext, StateHandler } from './stateTypes';
import type { MessageKey } from '../../i18n/messages';
import { t } from '../../i18n/translate';

/** One setting: the content field it lives in, the message argument its value fills, and a message per change. */
type Setting = {
  readonly field: string;
  readonly argument: string;
  readonly set: MessageKey;
  readonly changed: MessageKey;
  readonly removed: MessageKey;
};

/** What happened to a setting that was `before` and is `next`; null when nothing did. */
function changeOf(
  next: string | undefined,
  before: string | undefined,
): 'changed' | 'removed' | 'set' | null {
  if (next === before) {
    return null;
  }
  if (next === undefined) {
    return 'removed';
  }
  return before === undefined ? 'set' : 'changed';
}

/** The line of the change to {@link setting}; null when it did not change. */
function described(context: StateContext, setting: Setting): string | null {
  const value = textField(context.event.content, setting.field);
  const change = changeOf(value, textField(context.prev, setting.field));
  return change === null
    ? null
    : t(setting[change], { by: context.by, [setting.argument]: value ?? '' });
}

const NAME: Setting = {
  field: 'name',
  argument: 'name',
  set: 'matrix.state_name_set',
  changed: 'matrix.state_name_changed',
  removed: 'matrix.state_name_removed',
};

const TOPIC: Setting = {
  field: 'topic',
  argument: 'topic',
  set: 'matrix.state_topic_set',
  changed: 'matrix.state_topic_changed',
  removed: 'matrix.state_topic_removed',
};

const AVATAR: Setting = {
  field: 'url',
  argument: 'url',
  set: 'matrix.state_avatar_set',
  changed: 'matrix.state_avatar_changed',
  removed: 'matrix.state_avatar_removed',
};

const ALIAS: Setting = {
  field: 'alias',
  argument: 'alias',
  set: 'matrix.state_alias_set',
  changed: 'matrix.state_alias_changed',
  removed: 'matrix.state_alias_removed',
};

/** The room name set, changed or removed. */
export const nameText: StateHandler = (context) => described(context, NAME);

/** The topic set, changed or removed. */
export const topicText: StateHandler = (context) => described(context, TOPIC);

/** The room avatar set, changed or removed. */
export const avatarText: StateHandler = (context) => described(context, AVATAR);

/** The main address set, changed or removed; else a change to the alternative addresses. */
export const aliasText: StateHandler = (context) => {
  const main = described(context, ALIAS);
  const next = textList(context.event.content, 'alt_aliases').join(' ');
  const before = textList(context.prev, 'alt_aliases').join(' ');
  return main ?? (next === before ? null : t('matrix.state_alt_aliases', { by: context.by }));
};
