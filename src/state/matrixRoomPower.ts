/**
 * Who may do what in a Matrix room, from `m.room.power_levels` and
 * `m.room.create` (spec: `m.room.power_levels`). Without a power-levels event
 * the creator has level 100, everyone else 0, and every event needs level 0;
 * with one, the spec's defaults apply (`users_default` 0, `events_default` 0,
 * `state_default` 50). From room version 12 the creators outrank every level.
 */
import { type MatrixRoomState, stateContent, stringField } from './matrixRoom';
import { isRecord } from '../lib/guards';

/** The level the creator has when the room has no power-levels event. */
const CREATOR_LEVEL = 100;

/** The level `state_default` has when the event leaves it out. */
const DEFAULT_STATE_LEVEL = 50;

/** The first room version whose creators have unbounded power. */
const FIRST_UNBOUNDED_VERSION = 12;

/** An event to ask about: its type, and whether it is a state event. */
type SendKind = { readonly eventType: string; readonly isState: boolean };

/** A power level as the wire writes it: an integer, or (in old rooms) an integer in a string. */
function readLevel(value: unknown): number | undefined {
  const level = typeof value === 'string' && /^-?\d+$/.test(value) ? Number(value) : value;
  return typeof level === 'number' && Number.isSafeInteger(level) ? level : undefined;
}

/** The level {@link map} gives {@link key}, when {@link map} is an object that has the key. */
function levelAt(map: unknown, key: string): number | undefined {
  return isRecord(map) && Object.hasOwn(map, key) ? readLevel(map[key]) : undefined;
}

/** The users who created the room: the sender of `m.room.create`, then in version 12 its `additional_creators`. */
function creators(room: MatrixRoomState): readonly string[] {
  const create = room.stateEvents.get('m.room.create')?.get('');
  const extra = create?.content['additional_creators'];
  return [
    ...(create === undefined ? [] : [create.sender]),
    ...(Array.isArray(extra) ? extra.filter((id): id is string => typeof id === 'string') : []),
  ];
}

/** Whether the room's version gives its creators unbounded power. */
function hasUnboundedCreators(room: MatrixRoomState): boolean {
  const version = stringField(stateContent(room, 'm.room.create'), 'room_version') ?? '1';
  return /^\d+$/.test(version) && Number(version) >= FIRST_UNBOUNDED_VERSION;
}

/** The power level of {@link userId} in {@link room}. */
export function powerLevel(room: MatrixRoomState, userId: string): number {
  const made = creators(room);
  if (hasUnboundedCreators(room) && made.includes(userId)) {
    return Number.POSITIVE_INFINITY;
  }
  const levels = stateContent(room, 'm.room.power_levels');
  if (levels === undefined) {
    return made[0] === userId ? CREATOR_LEVEL : 0;
  }
  return levelAt(levels['users'], userId) ?? readLevel(levels['users_default']) ?? 0;
}

/** The level needed to send {@link kind}: its own entry in `events`, else `state_default` or `events_default`. */
function requiredLevel(room: MatrixRoomState, kind: SendKind): number {
  const levels = stateContent(room, 'm.room.power_levels');
  if (levels === undefined) {
    return 0;
  }
  const fallback = kind.isState
    ? (readLevel(levels['state_default']) ?? DEFAULT_STATE_LEVEL)
    : (readLevel(levels['events_default']) ?? 0);
  return levelAt(levels['events'], kind.eventType) ?? fallback;
}

/** Whether {@link userId} has the power to send an event of {@link kind}. */
export function canSend(room: MatrixRoomState, userId: string, kind: SendKind): boolean {
  return powerLevel(room, userId) >= requiredLevel(room, kind);
}

/** An action that names another user (spec: `m.room.power_levels` keys `invite`, `kick`, `ban`). */
export type ModerationAction = 'invite' | 'kick' | 'ban' | 'unban';

/** The level a user lacks to act, or the user they cannot act on. */
export type Refusal =
  | { readonly reason: 'level'; readonly needed: number; readonly have: number }
  | { readonly reason: 'outranked'; readonly theirs: number; readonly have: number };

/** The `power_levels` keys that gate each action: lifting a ban needs the kick level too. */
const ACTION_KEYS: Readonly<Record<ModerationAction, readonly ('invite' | 'kick' | 'ban')[]>> = {
  invite: ['invite'],
  kick: ['kick'],
  ban: ['ban'],
  unban: ['ban', 'kick'],
};

/** The level the spec gives a key when `power_levels` leaves it out. */
const DEFAULT_ACTION_LEVEL = { invite: 0, kick: 50, ban: 50 } as const;

/** The level the room asks for {@link key}; 0 when the room has no power-levels event, as for sending. */
function actionLevel(room: MatrixRoomState, key: keyof typeof DEFAULT_ACTION_LEVEL): number {
  const levels = stateContent(room, 'm.room.power_levels');
  return levels === undefined ? 0 : (readLevel(levels[key]) ?? DEFAULT_ACTION_LEVEL[key]);
}

/**
 * Why {@link userId} may not do {@link move} in {@link room}, or null when the
 * levels allow it: the user's level must reach the one the action asks for
 * and, for everything but an invite, stay above the target's.
 */
export function moderationRefusal(
  room: MatrixRoomState,
  userId: string,
  move: { readonly action: ModerationAction; readonly target: string },
): Refusal | null {
  const have = powerLevel(room, userId);
  const needed = Math.max(...ACTION_KEYS[move.action].map((key) => actionLevel(room, key)));
  if (have < needed) {
    return { reason: 'level', needed, have };
  }
  const theirs = powerLevel(room, move.target);
  return move.action !== 'invite' && theirs >= have ? { reason: 'outranked', theirs, have } : null;
}

/** Why {@link userId} may not send an event of {@link kind} in {@link room}, or null when they may. */
export function sendRefusal(room: MatrixRoomState, userId: string, kind: SendKind): Refusal | null {
  return canSend(room, userId, kind)
    ? null
    : { reason: 'level', needed: requiredLevel(room, kind), have: powerLevel(room, userId) };
}

/** The level `notifications.room` asks for when the power-levels event leaves it out. */
const DEFAULT_ROOM_PING_LEVEL = 50;

/** Whether {@link userId} has the power to notify the whole room with an `@room` mention. */
export function canPingRoom(room: MatrixRoomState, userId: string): boolean {
  const levels = stateContent(room, 'm.room.power_levels');
  const needed = levelAt(levels?.['notifications'], 'room') ?? DEFAULT_ROOM_PING_LEVEL;
  return powerLevel(room, userId) >= needed;
}

/** The level `redact` asks for when the room has no power-levels event or it leaves it out. */
const DEFAULT_REDACT_LEVEL = 50;

/** Whether {@link userId} has the room's `redact` level, which removing another user's message needs (one's own always goes). */
export function canRedactOthers(room: MatrixRoomState, userId: string): boolean {
  const levels = stateContent(room, 'm.room.power_levels');
  const needed = readLevel(levels?.['redact']) ?? DEFAULT_REDACT_LEVEL;
  return powerLevel(room, userId) >= needed;
}
