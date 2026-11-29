/**
 * Who is typing in a Matrix room (WFE-376, client-server API `m.typing`). Pure
 * state: the `ephemeral.events` of one joined room in a `/sync` go in, the
 * user ids typing now come out. The latest `m.typing` event replaces the list
 * wholesale; a response without one leaves it as it was.
 */

/** The part of an ephemeral event this model reads. */
export type EphemeralEvent = {
  readonly type: string;
  readonly content: Readonly<Record<string, unknown>>;
};

/** The user ids an `m.typing` content lists; anything that is not a list of strings counts as nobody. */
function userIdsOf(content: EphemeralEvent['content']): readonly string[] {
  const ids = content['user_ids'];
  return Array.isArray(ids)
    ? ids.filter((id): id is string => typeof id === 'string' && id !== '')
    : [];
}

/** The users typing after {@link events}: the last `m.typing` event's list, else {@link current}. */
export function applyTypingEvents(
  current: readonly string[],
  events: readonly EphemeralEvent[],
): readonly string[] {
  const latest = events.findLast((event) => event.type === 'm.typing');
  return latest === undefined ? current : userIdsOf(latest.content);
}
