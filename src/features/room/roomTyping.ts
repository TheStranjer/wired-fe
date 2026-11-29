/**
 * The words of a room's "who is typing" line (WFE-376): the display names of
 * the people typing, the reader left out, shown as one name, two names, or
 * "several people" from three on.
 */

import type { Translate } from '../../i18n/messages';
import { displayNameFor } from '../../state/matrixMembersNames';
import type { MatrixRoom } from '../../state/matrixSyncRoom';

/** Who types in {@link room} (nobody while it is not synced) besides the user {@link me}, once each, by their name in the room. */
export function typerNames(room: MatrixRoom | null, me: string): readonly string[] {
  if (room === null) {
    return [];
  }
  const others = new Set(room.typing.filter((userId) => userId !== me));
  return [...others].map((userId) => displayNameFor(room.members, userId));
}

/** "alice is typing…", "alice and bob are typing…", "several people are typing…"; the empty string for nobody. */
export function typingText(t: Translate, names: readonly string[]): string {
  const [first, second, third] = names;
  if (first === undefined) {
    return '';
  }
  if (second === undefined) {
    return t('features.room.typing_one', { name: first });
  }
  return third === undefined
    ? t('features.room.typing_two', { first, second })
    : t('features.room.typing_many');
}
