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

/** The level `notifications.room` asks for when the power-levels event leaves it out. */
const DEFAULT_ROOM_PING_LEVEL = 50;

/** Whether {@link userId} has the power to notify the whole room with an `@room` mention. */
export function canPingRoom(room: MatrixRoomState, userId: string): boolean {
  const levels = stateContent(room, 'm.room.power_levels');
  const needed = levelAt(levels?.['notifications'], 'room') ?? DEFAULT_ROOM_PING_LEVEL;
  return powerLevel(room, userId) >= needed;
}
