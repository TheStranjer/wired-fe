/**
 * The room members tests' scaffolding (WFE-379): the signed-in Matrix desk of
 * src/test/roomWindow with the members window of its room opened, member and
 * presence events built the way `/sync` words them, and an MSW homeserver that
 * answers `GET /rooms/{id}/members` with the full list or a refusal.
 */
import { HttpResponse, http } from 'msw';
import * as v from 'valibot';

import { ACCOUNT, ROOM_ID, type RoomSync, roomDesk, wireEvent } from './roomWindow';
import { server } from './server';
import { SyncResponseSchema } from '../api/schemas/matrix/sync';
import type { AppState } from '../state/appState';
import { type AppAction, appReducer } from '../state/reducer';
import { roomMembersOpen } from '../state/roomMembersWindow';
import { windowId } from '../windows/model';

/** The id of the members window of {@link ROOM_ID} for {@link ACCOUNT}. */
export const MEMBERS_WINDOW = windowId({
  kind: 'roomMembers',
  accountKey: ACCOUNT.key,
  target: ROOM_ID,
});

/** An `m.room.member` event for {@link userId}, in the wire's form. */
export function memberEvent(
  userId: string,
  membership: string,
  name?: string,
): Record<string, unknown> {
  const content = { membership, ...(name === undefined ? {} : { displayname: name }) };
  return {
    ...wireEvent(`$m-${userId}`, 'm.room.member', content),
    sender: userId,
    state_key: userId,
  };
}

/** The desk of src/test/roomWindow with the members window of its room opened and active. */
export function membersDesk(...syncs: readonly RoomSync[]): AppState {
  const desk = roomDesk(...syncs);
  const target = { accountKey: ACCOUNT.key, roomId: ROOM_ID };
  return appReducer(desk, { type: 'windows', action: roomMembersOpen(desk, target) });
}

/** The action that tells {@link ACCOUNT}'s state that {@link userId} is {@link presence}. */
export function presenceAction(userId: string, presence: string): AppAction {
  const events = [{ type: 'm.presence', sender: userId, content: { presence } }];
  const response = v.parse(SyncResponseSchema, { next_batch: 's2', presence: { events } });
  return { type: 'matrixSynced', accountKey: ACCOUNT.key, response };
}

/** Where the homeserver of {@link ACCOUNT} serves the members of {@link ROOM_ID}. */
const MEMBERS_URL = `${ACCOUNT.origin}/_matrix/client/v3/rooms/:room/members`;

/** Answer the members call with {@link chunk}, each event naming its room as the endpoint does; the returned list gets the token of each call. */
export function serveMembers(chunk: readonly Record<string, unknown>[]): string[] {
  const tokens: string[] = [];
  server.use(
    http.get(MEMBERS_URL, ({ request }) => {
      tokens.push(request.headers.get('Authorization') ?? '');
      return HttpResponse.json({ chunk: chunk.map((event) => ({ room_id: ROOM_ID, ...event })) });
    }),
  );
  return tokens;
}

/** Refuse the members call, as a room the account may not read. */
export function refuseMembers(): void {
  server.use(
    http.get(MEMBERS_URL, () =>
      HttpResponse.json({ errcode: 'M_FORBIDDEN', error: 'Not allowed' }, { status: 403 }),
    ),
  );
}
