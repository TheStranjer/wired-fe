/**
 * Reads the answers of the backed-up room keys endpoints (WFE-398): the text of
 * `GET /v3/room_keys/keys` (every room), `.../keys/{roomId}` (one room's
 * sessions) and `.../keys/{roomId}/{sessionId}` (one session) is parsed with
 * valibot before anything else sees it. A session keeps only its encrypted
 * `session_data`; the library decrypts it with the backup key.
 */
import * as v from 'valibot';

import { decode } from './backupInfo';
import type { RawResponse } from './raw';

/** The encrypted form of one backed-up session (`m.megolm_backup.v1.curve25519-aes-sha2`). */
export type BackedUpSession = {
  readonly ephemeral: string;
  readonly mac: string;
  readonly ciphertext: string;
};

/** Backed-up sessions by room id, then session id. */
export type BackedUpRooms = ReadonlyMap<string, ReadonlyMap<string, BackedUpSession>>;

/** One `KeyBackupData`: only its encrypted `session_data` matters. */
const SessionSchema = v.pipe(
  v.object({
    session_data: v.object({ ephemeral: v.string(), mac: v.string(), ciphertext: v.string() }),
  }),
  v.transform((data): BackedUpSession => data.session_data),
);

/** The `sessions` of one room, by session id. */
const SessionsSchema = v.pipe(
  v.record(v.string(), SessionSchema),
  v.transform((sessions) => new Map(Object.entries(sessions))),
);

/** `GET /v3/room_keys/keys`: every room's sessions. */
const AllSchema = v.pipe(
  v.object({ rooms: v.record(v.string(), v.object({ sessions: SessionsSchema })) }),
  v.transform(
    (all): BackedUpRooms =>
      new Map(Object.entries(all.rooms).map(([id, room]) => [id, room.sessions])),
  ),
);

/** The sessions of {@link raw}, the answer for every room; null when it is not one. */
export function readAllKeys(raw: RawResponse): BackedUpRooms | null {
  const parsed = v.safeParse(AllSchema, decode(raw.body));
  return parsed.success ? parsed.output : null;
}

/** The sessions of room {@link roomId} in {@link raw}; null when it is not a room's answer. */
export function readRoomKeys(raw: RawResponse, roomId: string): BackedUpRooms | null {
  const parsed = v.safeParse(v.object({ sessions: SessionsSchema }), decode(raw.body));
  return parsed.success ? new Map([[roomId, parsed.output.sessions]]) : null;
}

/** The session {@link sessionId} of room {@link roomId} in {@link raw}; null when it is not one's answer. */
export function readSessionKey(
  raw: RawResponse,
  ids: { readonly roomId: string; readonly sessionId: string },
): BackedUpRooms | null {
  const parsed = v.safeParse(SessionSchema, decode(raw.body));
  return parsed.success ? new Map([[ids.roomId, new Map([[ids.sessionId, parsed.output]])]]) : null;
}
