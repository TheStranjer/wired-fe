/**
 * What the UI shows and asks of a Matrix room besides its name and power
 * levels: topic, avatar, join rule, encryption, direct-message flag and
 * tombstone, each read from one state event (spec: `m.room.topic`,
 * `m.room.avatar`, `m.room.join_rules`, `m.room.encryption`, `m.room.tombstone`).
 */
import { type MatrixRoomState, stateContent, stringField } from './matrixRoom';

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

/** The room a room was replaced by, and the server's message about it. */
type Tombstone = { readonly body: string; readonly replacementRoom: string };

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
  const content = stateContent(room, 'm.room.tombstone');
  const replacementRoom = stringField(content, 'replacement_room');
  return replacementRoom === undefined
    ? null
    : { body: stringField(content, 'body') ?? '', replacementRoom };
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
