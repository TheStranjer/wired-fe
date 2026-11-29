/**
 * How to show a Matrix member's name (client-server API, "Calculating the
 * display name for a user"): the user id when there is no name, `Name
 * (@user:server)` when the name is shared or could pass for a user id.
 */
import type { MatrixMembers } from './matrixMembers';

/** The bidi controls: ALM, LRM, RLM, the embeddings and overrides, and the isolates. */
const BIDI_CONTROLS = /[؜‎‏‪-‮⁦-⁩]/gu;

/** Something shaped like `@local:server`, anywhere in a name. */
const MXID_SHAPE = /@[^\s:@]+:[^\s:@]/u;

/** A display name without bidi controls, trimmed; possibly empty. */
function cleanName(name: string | undefined): string {
  return (name ?? '').replace(BIDI_CONTROLS, '').trim();
}

/** Whether another joined or invited member shows the same name. */
function isShared(members: MatrixMembers, userId: string, name: string): boolean {
  return [...members.byUserId].some(
    ([otherId, other]) =>
      otherId !== userId &&
      (other.membership === 'join' || other.membership === 'invite') &&
      cleanName(other.displayName) === name,
  );
}

/** The name to show for a user in this room. */
export function displayNameFor(members: MatrixMembers, userId: string): string {
  const name = cleanName(members.byUserId.get(userId)?.displayName);
  if (name === '') {
    return userId;
  }
  return MXID_SHAPE.test(name) || isShared(members, userId, name) ? `${name} (${userId})` : name;
}
