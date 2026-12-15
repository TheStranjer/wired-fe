/**
 * Whether the scopes a session holds cover the scopes an app asks for
 * (WFE-518), by wired-be's rule: it refuses to approve a request wider than
 * the approving token. Pure.
 */

/** Whether the one scope {@link held} grants the one scope {@link asked}. */
function grants(held: string, asked: string): boolean {
  return (
    held === asked ||
    (held === 'follow' && (asked === 'read:follows' || asked === 'write:follows')) ||
    asked.startsWith(`${held}:`)
  );
}

/** Whether every scope of {@link asked} is granted by some scope of {@link held}. */
export function coversScopes(held: readonly string[], asked: readonly string[]): boolean {
  return missingScopes(held, asked).length === 0;
}

/** The scopes of {@link asked} that no scope of {@link held} grants, in asked order. */
export function missingScopes(held: readonly string[], asked: readonly string[]): string[] {
  return asked.filter((scope) => !held.some((have) => grants(have, scope)));
}
