/**
 * The latest Matrix presence of every user an account has heard of (WFE-378,
 * client-server API `m.presence`). Pure state: the top-level `presence.events`
 * of `/sync` go in, the presence of one user comes out. A user nobody has sent
 * a presence for reads as offline.
 */
import type { PresenceState } from '../api/matrix/presence';

/** What is known of one user's presence. */
export type MatrixPresence = {
  readonly state: PresenceState;
  /** How long ago the user was last active, in milliseconds, when the server said. */
  readonly lastActiveAgoMs?: number;
  /** Whether the user is active right now, when the server said. */
  readonly currentlyActive?: boolean;
  /** The user's own words about their state; absent when they set none. */
  readonly statusMsg?: string;
};

/** The presence of each user, by Matrix user id. */
export type MatrixPresenceMap = ReadonlyMap<string, MatrixPresence>;

/** The part of an `m.presence` event this model reads. */
export type PresenceEvent = {
  readonly type: string;
  readonly sender?: string | undefined;
  readonly content: Readonly<Record<string, unknown>>;
};

/** What a user with no presence event reads as. */
const UNKNOWN_PRESENCE: MatrixPresence = { state: 'offline' };

/** Whether a wire value is one of the presence states. */
function isPresenceState(value: unknown): value is PresenceState {
  return value === 'online' || value === 'unavailable' || value === 'offline';
}

/** Reads the presence an `m.presence` content sets, or null when it has no usable state. */
function readPresence(content: PresenceEvent['content']): MatrixPresence | null {
  const { presence, last_active_ago: ago, currently_active: active, status_msg: msg } = content;
  if (!isPresenceState(presence)) {
    return null;
  }
  return {
    state: presence,
    ...(typeof ago === 'number' ? { lastActiveAgoMs: ago } : {}),
    ...(typeof active === 'boolean' ? { currentlyActive: active } : {}),
    ...(typeof msg === 'string' && msg !== '' ? { statusMsg: msg } : {}),
  };
}

/** The user an `m.presence` event is about, or null when it is another event or names no sender. */
function senderOf(event: PresenceEvent): string | null {
  return event.type === 'm.presence' && event.sender !== undefined && event.sender !== ''
    ? event.sender
    : null;
}

/** Applies `m.presence` events in order; later ones replace the earlier presence of a user, other events are ignored. */
export function applyPresenceEvents(
  map: MatrixPresenceMap,
  events: readonly PresenceEvent[],
): MatrixPresenceMap {
  const next = new Map(map);
  for (const event of events) {
    const sender = senderOf(event);
    const presence = sender === null ? null : readPresence(event.content);
    if (sender !== null && presence !== null) {
      next.set(sender, presence);
    }
  }
  return next;
}

/** The presence of {@link userId}: offline when none was sent. */
export function presenceFor(map: MatrixPresenceMap, userId: string): MatrixPresence {
  return map.get(userId) ?? UNKNOWN_PRESENCE;
}
