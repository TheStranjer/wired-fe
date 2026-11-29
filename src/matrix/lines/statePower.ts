/**
 * `m.room.power_levels` as a line: who changed the levels, and which users
 * were promoted or demoted.
 */
import type { StateContent, StateContext, StateHandler } from './stateTypes';
import { t } from '../../i18n/translate';
import { isRecord } from '../../lib/guards';
import { displayNameFor } from '../../state/matrixMembersNames';

/** A level as the wire writes it: a finite number, else undefined. */
function levelOf(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

/** The `users` map of a power-levels content; empty when it is missing or malformed. */
function usersOf(content: StateContent): Readonly<Record<string, unknown>> {
  const users = content['users'];
  return isRecord(users) && !Array.isArray(users) ? users : {};
}

/** The level `userId` has under {@link content}: its own, else `users_default`, else 0. */
function levelIn(content: StateContent, userId: string): number {
  return levelOf(usersOf(content)[userId]) ?? levelOf(content['users_default']) ?? 0;
}

/** The users whose level differs between the content before and after, each once. */
function changedUsers(next: StateContent, before: StateContent): readonly string[] {
  const ids = new Set([...Object.keys(usersOf(next)), ...Object.keys(usersOf(before))]);
  return [...ids].filter((id) => levelIn(next, id) !== levelIn(before, id));
}

/** One user's change: "Name from 0 to 50". */
function userChange(context: StateContext, userId: string): string {
  return t('matrix.state_power_user', {
    name: displayNameFor(context.members, userId),
    from: levelIn(context.prev, userId),
    to: levelIn(context.event.content, userId),
  });
}

/** The power levels changed, listing the users promoted or demoted. */
export const powerText: StateHandler = (context) => {
  const users = changedUsers(context.event.content, context.prev);
  if (users.length === 0) {
    return t('matrix.state_power_levels', { by: context.by });
  }
  const changes = users.map((userId) => userChange(context, userId)).join(', ');
  return t('matrix.state_power_levels_users', { by: context.by, changes });
};
