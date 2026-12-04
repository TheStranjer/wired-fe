/**
 * What the UI shows and asks of a Matrix room besides its name and power
 * levels: topic, avatar, join rule, encryption, direct-message flag,
 * tombstone and predecessor, each read from one state event (spec: `m.room.topic`,
 * `m.room.avatar`, `m.room.join_rules`, `m.room.encryption`, `m.room.tombstone`),
 * and which joined rooms an upgrade has superseded.
 */
import { type MatrixRoomState, stateContent, stateEvent, stringField } from './matrixRoom';
import type { MatrixRoom } from './matrixSyncRoom';
import { isRecord } from '../lib/guards';

/** A join rule of `m.room.join_rules`. */
type JoinRule = 'public' | 'knock' | 'invite' | 'private' | 'restricted' | 'knock_restricted';

/** The join rules the spec defines. */
const JOIN_RULES: readonly JoinRule[] = [
  'public',
  'knock',
  'invite',
  'private',
  'restricted',
  'knock_restricted',
];

/** The algorithm of `m.room.encryption` the spec requires support for. */
const MEGOLM = 'm.megolm.v1.aes-sha2';

/** The spec's default for how long a Megolm session lasts, in milliseconds (one week). */
const DEFAULT_ROTATION_MS = 604_800_000;

/** The spec's default for how many messages a Megolm session carries. */
const DEFAULT_ROTATION_MSGS = 100;

/** How a room encrypts: the algorithm and when a session is replaced. */
type EncryptionSettings = {
  readonly algorithm: string;
  readonly rotationPeriodMs: number;
  readonly rotationPeriodMsgs: number;
};

/** The room a room was replaced by, the server's message about it and who sent the tombstone. */
type Tombstone = {
  readonly body: string;
  readonly replacementRoom: string;
  /** The Matrix user id that upgraded the room. */
  readonly sender: string;
};

/** The topic, when the room has a non-empty one. */
export function topic(room: MatrixRoomState): string | null {
  const text = stringField(stateContent(room, 'm.room.topic'), 'topic');
  return text === undefined || text === '' ? null : text;
}

/** The avatar as an `mxc://` URI, when the room has one. */
export function avatarUrl(room: MatrixRoomState): string | null {
  const url = stringField(stateContent(room, 'm.room.avatar'), 'url');
  return url?.startsWith('mxc://') === true ? url : null;
}

/** The join rule; a room without a known one is `invite` only, the safe reading. */
export function joinRule(room: MatrixRoomState): JoinRule {
  const rule = stringField(stateContent(room, 'm.room.join_rules'), 'join_rule') ?? 'invite';
  return JOIN_RULES.find((known) => known === rule) ?? 'invite';
}

/** Whether the room has an `m.room.encryption` event: from then on it stays encrypted. */
export function isEncrypted(room: MatrixRoomState): boolean {
  return stateContent(room, 'm.room.encryption') !== undefined;
}

/** A positive integer field, else {@link fallback}. */
function positiveInt(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : fallback;
}

/** How the room encrypts, with the spec's defaults for what the event leaves out; null when it is not encrypted. */
export function encryptionSettings(room: MatrixRoomState): EncryptionSettings | null {
  const content = stateContent(room, 'm.room.encryption');
  if (content === undefined) {
    return null;
  }
  return {
    algorithm: stringField(content, 'algorithm') ?? MEGOLM,
    rotationPeriodMs: positiveInt(content['rotation_period_ms'], DEFAULT_ROTATION_MS),
    rotationPeriodMsgs: positiveInt(content['rotation_period_msgs'], DEFAULT_ROTATION_MSGS),
  };
}

/** Whether the caller's `m.direct` set (room ids) lists the room. */
export function isDirect(room: MatrixRoomState, directRoomIds: ReadonlySet<string>): boolean {
  return directRoomIds.has(room.roomId);
}

/** The tombstone, when the room was replaced by an upgrade. */
export function tombstone(room: MatrixRoomState): Tombstone | null {
  const event = stateEvent(room, 'm.room.tombstone');
  const replacementRoom = stringField(event?.content, 'replacement_room');
  return event === undefined || replacementRoom === undefined
    ? null
    : { body: stringField(event.content, 'body') ?? '', replacementRoom, sender: event.sender };
}

/** The room {@link room} was replaced by; null when it was not replaced. */
export function replacementOf(room: MatrixRoom): string | null {
  return tombstone(room.state)?.replacementRoom ?? null;
}

/** Whether {@link room} was replaced by a room that is among {@link rooms}, the ones the account has joined. */
export function superseded(room: MatrixRoom, rooms: ReadonlyMap<string, MatrixRoom>): boolean {
  const next = replacementOf(room);
  return next !== null && rooms.has(next);
}

/** The room this one continues, from `predecessor.room_id` of `m.room.create`; null when it continues none. */
export function predecessor(room: MatrixRoomState): string | null {
  const old = stateContent(room, 'm.room.create')?.['predecessor'];
  return stringField(isRecord(old) ? old : undefined, 'room_id') ?? null;
}

/** How much history a room shows its members (`m.room.history_visibility`). */
export type HistoryVisibility = 'invited' | 'joined' | 'shared' | 'world_readable';

/** The visibilities the spec defines. */
const HISTORY_VISIBILITIES: readonly HistoryVisibility[] = [
  'invited',
  'joined',
  'shared',
  'world_readable',
];

/** The history visibility; the spec's default, `shared`, for a room without a known one. */
export function historyVisibility(room: MatrixRoomState): HistoryVisibility {
  const value = stringField(stateContent(room, 'm.room.history_visibility'), 'history_visibility');
  return HISTORY_VISIBILITIES.find((known) => known === value) ?? 'shared';
}
