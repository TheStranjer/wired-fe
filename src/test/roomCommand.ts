/**
 * The Matrix room command harness (WFE-373, AGENTS.md "Testing"): a command
 * context whose focused window is the signed-in room window of
 * src/test/roomWindow, a homeserver that records what the command sent, and
 * the state events that make lain powerful or not. Tests say only what
 * matters to them.
 */
import { HttpResponse, type JsonBodyType, http } from 'msw';
import { vi } from 'vitest';

import { fakeCommandContext } from './commandContext';
import { type RoomSync, roomDesk, roomSync, stateEvent, wireEvent } from './roomWindow';
import { server } from './server';
import type { CommandContext } from '../commands/types';
import type { AppState } from '../state/appState';

/** Another user of the room. */
export const OTHER = '@bob:wired.example';

/** The room's `m.room.create`, sent by lain, who is then its creator at level 100. */
export const CREATED_BY_ME = stateEvent('$create', 'm.room.create', { room_version: '10' });

/** An `m.room.power_levels` event with {@link content}. */
export function levels(content: Record<string, unknown>): Record<string, unknown> {
  return stateEvent('$levels', 'm.room.power_levels', content);
}

/** An `m.room.member` event for {@link userId}. */
export function member(
  userId: string,
  membership: string,
  displayname?: string,
): Record<string, unknown> {
  const content = displayname === undefined ? { membership } : { membership, displayname };
  return {
    ...wireEvent(`$m${userId}`, 'm.room.member', content),
    state_key: userId,
    sender: userId,
  };
}

/** A command context focused on the room window of {@link state}, and the lines it printed. */
export function contextOn(state: AppState): {
  readonly context: CommandContext;
  readonly print: ReturnType<typeof vi.fn>;
} {
  const print = vi.fn();
  return { context: fakeCommandContext({ state, windows: state.windows, print }), print };
}

/** {@link contextOn} the room window of a `/sync` that said {@link sync}. */
export function roomContext(sync: Partial<RoomSync>): ReturnType<typeof contextOn> {
  return contextOn(roomDesk(roomSync(sync)));
}

/** One request the homeserver received. */
export type Sent = {
  readonly method: string;
  /** The path after `/_matrix/client`, as sent. */
  readonly path: string;
  readonly body: unknown;
};

/** Answers every Matrix call of lain's homeserver with {@link body} and {@link status}, and records the calls. */
export function homeserver(status = 200, body: unknown = {}): Sent[] {
  const sent: Sent[] = [];
  server.use(
    http.all('https://wired.example/_matrix/client/*', async ({ request }) => {
      const text = await request.text();
      sent.push({
        method: request.method,
        path: new URL(request.url).pathname.replace('/_matrix/client', ''),
        body: text === '' ? null : (JSON.parse(text) as unknown),
      });
      return HttpResponse.json(body as JsonBodyType, { status });
    }),
  );
  return sent;
}
