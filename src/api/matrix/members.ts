/**
 * `GET /_matrix/client/v3/rooms/{roomId}/members` and `.../joined_members`
 * (client-server API `rooms.yaml`): who is in a room.
 */
import * as v from 'valibot';

import { type ClientEvent, ClientEventSchema } from './event';
import { joinPath } from './path';
import { type MatrixSession, matrixRequest } from './request';
import type { Result } from '../../lib/result';
import type { ApiError } from '../errors';

/** The memberships `/members` can filter on. */
type Membership = 'join' | 'invite' | 'knock' | 'leave' | 'ban';

/** What to ask {@link getRoomMembers} for. */
export type MembersOptions = {
  readonly roomId: string;
  /** A sync `prev_batch` token: the members at that point in time. */
  readonly at?: string;
  /** Only members with this membership. */
  readonly membership?: Membership;
  /** Only members without this membership. */
  readonly notMembership?: Membership;
};

/** The wire answer: the `m.room.member` events, as they are. */
const MembersSchema: v.GenericSchema<unknown, readonly ClientEvent[]> = v.pipe(
  v.object({ chunk: v.array(ClientEventSchema) }),
  v.transform((body) => body.chunk),
);

/** Fetches the `m.room.member` events of a room. */
export async function getRoomMembers(
  session: MatrixSession,
  options: MembersOptions,
  signal?: AbortSignal,
): Promise<Result<readonly ClientEvent[], ApiError>> {
  return await matrixRequest(session, {
    method: 'GET',
    path: joinPath('v3', 'rooms', options.roomId, 'members'),
    query: {
      at: options.at,
      membership: options.membership,
      not_membership: options.notMembership,
    },
    schema: MembersSchema,
    signal,
  });
}

/** A joined member's profile as the room knows it; a field the member never set is null. */
export type JoinedMember = {
  readonly displayName: string | null;
  readonly avatarUrl: string | null;
};

/** The wire answer, mapped onto a record of {@link JoinedMember} by user id. */
const JoinedMembersSchema: v.GenericSchema<
  unknown,
  Readonly<Record<string, JoinedMember>>
> = v.pipe(
  v.object({
    joined: v.record(
      v.string(),
      v.object({ display_name: v.optional(v.string()), avatar_url: v.optional(v.string()) }),
    ),
  }),
  v.transform((body) =>
    Object.fromEntries(
      Object.entries(body.joined).map(([userId, member]) => [
        userId,
        { displayName: member.display_name ?? null, avatarUrl: member.avatar_url ?? null },
      ]),
    ),
  ),
);

/** Fetches the joined members of a room with their room profiles, by user id. */
export async function getJoinedMembers(
  session: MatrixSession,
  roomId: string,
  signal?: AbortSignal,
): Promise<Result<Readonly<Record<string, JoinedMember>>, ApiError>> {
  return await matrixRequest(session, {
    method: 'GET',
    path: joinPath('v3', 'rooms', roomId, 'joined_members'),
    schema: JoinedMembersSchema,
    signal,
  });
}
