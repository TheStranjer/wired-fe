/**
 * The desk the Matrix whois tests share (WFE-379): lain holds a power level in
 * a room that bob is in, and an MSW homeserver answers `GET /profile/{userId}`.
 * The window itself is rendered by `src/features/profile/whoisHarness`, which
 * needs the profile window kind that this layer may not import.
 */
import { HttpResponse, http } from 'msw';
import * as v from 'valibot';

import { memberEvent } from './roomMembersDesk';
import { ACCOUNT, ME, ROOM_ID, roomDesk, roomSync, stateEvent } from './roomWindow';
import { server } from './server';
import { SyncResponseSchema } from '../api/schemas/matrix/sync';
import type { AppState } from '../state/appState';
import { appReducer } from '../state/reducer';

/** The user the whois is about. */
export const BOB = '@bob:wired.example';

/** Whom a whois is about, as the window is opened: the account, the user and the room it was asked for from. */
type WhoisAbout = {
  readonly accountKey: string;
  readonly userId: string;
  readonly roomId: string | null;
};

/** The whois of {@link BOB}, asked for from the room, with {@link change} applied. */
export function bobInRoom(change: Partial<WhoisAbout> = {}): WhoisAbout {
  return { accountKey: ACCOUNT.key, userId: BOB, roomId: ROOM_ID, ...change };
}

/** Answer `GET /profile/{userId}` with {@link body}. */
export function serveProfile(body: Record<string, unknown>): void {
  server.use(
    http.get(`${ACCOUNT.origin}/_matrix/client/v3/profile/:userId`, () => HttpResponse.json(body)),
  );
}

/** The desk where lain holds {@link level} in the room and bob is {@link membership} there. */
export function whoisDesk(level: number, membership = 'join'): AppState {
  return roomDesk(
    roomSync({
      state: [
        stateEvent('$n', 'm.room.name', { name: 'the wired' }),
        stateEvent('$pl', 'm.room.power_levels', { users: { [ME]: level } }),
        memberEvent(ME, 'join', 'Lain'),
        memberEvent(BOB, membership, 'Bob'),
      ],
    }),
  );
}

/** The id of the second room {@link withLobby} delivers. */
const LOBBY_ID = '!lobby:wired.example';

/** {@link base} after `/sync` delivered the room {@link roomId} with the state {@link events}, joined by lain and bob. */
function withBobsRoom(
  base: AppState,
  roomId: string,
  events: readonly Record<string, unknown>[],
): AppState {
  const members = [memberEvent(ME, 'join', 'Lain'), memberEvent(BOB, 'join', 'Bob')];
  const response = v.parse(SyncResponseSchema, {
    next_batch: 's2',
    rooms: { join: { [roomId]: { state: { events: [...events, ...members] } } } },
  });
  return appReducer(base, { type: 'matrixSynced', accountKey: ACCOUNT.key, response });
}

/** {@link base} after `/sync` delivered a second room, "a lobby", that bob has joined too. */
export function withLobby(base: AppState): AppState {
  return withBobsRoom(base, LOBBY_ID, [stateEvent('$ln', 'm.room.name', { name: 'a lobby' })]);
}

/** The id of the room {@link withUpgraded} delivers. */
export const OLD_ID = '!old:wired.example';

/** {@link base} after `/sync` delivered an old "the wired", joined by bob, whose tombstone names {@link replacement}. */
export function withUpgraded(base: AppState, replacement: string): AppState {
  return withBobsRoom(base, OLD_ID, [
    stateEvent('$on', 'm.room.name', { name: 'the wired' }),
    stateEvent('$ot', 'm.room.tombstone', { replacement_room: replacement }),
  ]);
}
