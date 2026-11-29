/**
 * The homeserver side of the room scrollback tests (WFE-370): `/messages` of
 * {@link ROOM_ID} answered one request after the other, each request recorded
 * as the query it carried, and the events a page lists.
 */
import { HttpResponse, http } from 'msw';

import { ME, ROOM_ID, wireEvent } from './roomWindow';
import { server } from './server';

/** One page of `/messages`. */
export type MessagesPage = {
  readonly end?: string;
  readonly chunk: readonly Record<string, unknown>[];
  readonly state?: readonly Record<string, unknown>[];
};

/** A text event as `/messages` lists it, `room_id` included. */
export function pagedText(id: string, body = id, sender = ME): Record<string, unknown> {
  return {
    ...wireEvent(id, 'm.room.message', { msgtype: 'm.text', body }),
    room_id: ROOM_ID,
    sender,
  };
}

/** The `m.room.member` event that gives {@link user} the display name {@link name}, as lazy loading sends it in `state`. */
export function pagedMember(user: string, name: string): Record<string, unknown> {
  return {
    ...wireEvent('$member', 'm.room.member', { membership: 'join', displayname: name }),
    room_id: ROOM_ID,
    sender: user,
    state_key: user,
  };
}

/**
 * Serves `/messages` of the room: request number n (from 0) is answered with
 * what {@link answer} makes of n, a page or, for null, a server error. Returns
 * the queries the requests carried, in order.
 */
export function serveMessages(
  answer: (n: number) => Promise<MessagesPage | null> | MessagesPage | null,
): URLSearchParams[] {
  const seen: URLSearchParams[] = [];
  server.use(
    http.get(
      `https://wired.example/_matrix/client/v3/rooms/${encodeURIComponent(ROOM_ID)}/messages`,
      async ({ request }) => {
        seen.push(new URL(request.url).searchParams);
        const page = await answer(seen.length - 1);
        return page === null
          ? HttpResponse.json({ errcode: 'M_UNKNOWN', error: 'boom' }, { status: 500 })
          : HttpResponse.json({ start: 'start', ...page });
      },
    ),
  );
  return seen;
}
