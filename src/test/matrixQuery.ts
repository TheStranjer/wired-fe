/**
 * The harness of the `/query @user:server` tests (WFE-374): a homeserver that
 * answers the three calls the Matrix path makes from a script and records
 * them, and a command context on the desk of lain's joined room.
 */
import { HttpResponse, type JsonBodyType, http } from 'msw';
import { vi } from 'vitest';

import { fakeCommandContext } from './commandContext';
import { MATRIX_PROFILE } from './matrixSession';
import { ACCOUNT, roomDesk, roomSync } from './roomWindow';
import { server } from './server';
import { command } from '../commands/defs/query';
import type { CommandContext } from '../commands/types';
import { type AppState, initialAppState } from '../state/appState';
import { appReducer } from '../state/reducer';

/** The user every test talks to. */
export const BOB = '@bob:other.example';

/** The room the homeserver creates. */
export const NEW_ROOM = '!new:wired.example';

/** One answer of the homeserver. */
type Reply = { readonly status: number; readonly body: JsonBodyType };

/** What a test makes the homeserver answer; the rest succeeds. */
type Script = { readonly direct?: Reply; readonly create?: Reply; readonly save?: Reply };

/** One request the homeserver received. */
type Sent = { readonly method: string; readonly path: string; readonly body: unknown };

/** The `m.direct` account data of lain, as the homeserver's path spells it. */
export const DIRECT_PATH = '/v3/user/%40lain%3Awired.example/account_data/m.direct';

/** Serves the three calls the command makes from {@link script} and records them. */
export function serve(script: Script): Sent[] {
  const sent: Sent[] = [];
  const reply = (given: Reply | undefined, fallback: JsonBodyType): Response =>
    HttpResponse.json(given?.body ?? fallback, { status: given?.status ?? 200 });
  server.use(
    http.all('https://wired.example/_matrix/client/*', async ({ request }) => {
      const text = await request.text();
      const path = new URL(request.url).pathname.replace('/_matrix/client', '');
      sent.push({ method: request.method, path, body: text === '' ? null : JSON.parse(text) });
      if (path === '/v3/createRoom') {
        return reply(script.create, { room_id: NEW_ROOM });
      }
      return request.method === 'GET' ? reply(script.direct, {}) : reply(script.save, {});
    }),
  );
  return sent;
}

/** A session context on the desk of lain's joined room, with the window asks recorded. */
export function contextOf(state: AppState = roomDesk(roomSync({}))): {
  readonly context: CommandContext;
  readonly dispatchWindows: ReturnType<typeof vi.fn>;
} {
  const dispatchWindows = vi.fn();
  return {
    context: fakeCommandContext({ state, windows: state.windows, dispatchWindows }),
    dispatchWindows,
  };
}

/** The same account without a Matrix identity, though its instance has Matrix. */
export function withoutIdentity(): AppState {
  const { key, origin, accountId, handle, token, refreshToken, expiresAt } = ACCOUNT;
  const bare = { key, origin, accountId, handle, token, refreshToken, expiresAt };
  const signedIn = appReducer(initialAppState(), {
    type: 'accounts',
    accounts: [bare],
    activeKey: key,
  });
  return appReducer(signedIn, { type: 'profile', profile: MATRIX_PROFILE });
}

/** Run `/query` for {@link word} in place. */
export async function query(word: string, context: CommandContext): ReturnType<typeof command.run> {
  return await command.run(`${word} --in here`, context);
}
