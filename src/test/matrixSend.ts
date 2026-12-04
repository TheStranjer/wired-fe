/**
 * The scaffolding of the Matrix send tests (WFE-371): a desk whose app state
 * moves with every dispatch, and a `fetch` that answers the `PUT .../send`
 * calls from a list and records them. Nothing reaches a network.
 */
import { vi } from 'vitest';

import {
  ACCOUNT,
  ROOM_ID,
  type RoomSync,
  roomDesk,
  roomSync,
  roomSynced,
  textEvent,
} from './roomWindow';
import type { AppState } from '../state/appState';
import type { MatrixEchoAction } from '../state/matrixEcho';
import type { MatrixTimeline } from '../state/matrixTimelineTypes';
import { type AppAction, appReducer } from '../state/reducer';
import type { PostContext } from '../state/windowKind';

/** A desk that follows what a send dispatches. */
export type SendDesk = {
  /** The app state as it is now. */
  readonly state: () => AppState;
  /** The context a send runs with, over the state as it is now. */
  readonly context: () => Pick<PostContext, 'state' | 'dispatch' | 'now' | 'refresh'>;
  /** The action of a `/sync` that delivers {@link event} as the server's copy of transaction {@link txnId}. */
  readonly confirm: (txnId: string, eventId: string, body: string) => AppAction;
  /** The room the sends go to, as the state holds it now. */
  readonly timeline: () => MatrixTimeline;
  readonly dispatch: (action: AppAction) => void;
};

/** A desk with the room {@link sync} describes, lain signed in. */
export function sendDesk(sync: RoomSync): SendDesk {
  let current = roomDesk(sync);
  const dispatch = (action: AppAction): void => {
    current = appReducer(current, action);
  };
  return {
    state: () => current,
    dispatch,
    context: () => ({ state: current, dispatch, now: () => new Date(Date.UTC(2026, 0, 3)) }),
    confirm: (txnId, eventId, body) =>
      roomSynced(
        roomSync({
          timeline: [{ ...textEvent(eventId, body), unsigned: { transaction_id: txnId } }],
        }),
      ),
    timeline: () => {
      const room = current.matrix.get(ACCOUNT.key)?.rooms.get(ROOM_ID);
      if (room === undefined) {
        throw new Error('no room');
      }
      return room.timeline;
    },
  };
}

/** What {@link recordEchoes} gives: a context to send with, and the echo changes it dispatched so far. */
type EchoRecord = {
  readonly context: ReturnType<SendDesk['context']>;
  readonly changes: readonly MatrixEchoAction['change'][];
};

/** The context of {@link desk}, recording every echo change it dispatches, in order, before applying it. */
export function recordEchoes(desk: SendDesk): EchoRecord {
  const changes: MatrixEchoAction['change'][] = [];
  const dispatch = (action: AppAction): void => {
    if (action.type === 'matrixEcho') {
      changes.push(action.change);
    }
    desk.dispatch(action);
  };
  return { context: { ...desk.context(), dispatch }, changes };
}

/** One request the fake homeserver saw. */
export type SeenSend = { readonly method: string; readonly path: string; readonly body: unknown };

/**
 * Makes `fetch` answer each call with the next of {@link answers} and returns
 * the calls it has seen so far. An exhausted list is a test bug and throws.
 */
export function answerSends(...answers: readonly Response[]): SeenSend[] {
  const seen: SeenSend[] = [];
  const queue = [...answers];
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    await Promise.resolve();
    const answer = queue.shift();
    if (answer === undefined) {
      throw new Error('no answer left');
    }
    const url = new URL(input instanceof Request ? input.url : String(input));
    seen.push({
      method: init?.method ?? 'GET',
      path: url.pathname,
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : null,
    });
    return answer;
  });
  return seen;
}

/** The transaction id a seen send used: the last segment of its path. */
export function txnOf(call: Pick<SeenSend, 'path'> | undefined): string {
  return call?.path.split('/').at(-1) ?? '';
}

/** The room every send goes to, as the target of a send. */
export const TARGET = { accountKey: ACCOUNT.key, roomId: ROOM_ID };

/** The homeserver taking a message as {@link eventId}. */
export function sent(eventId = '$sent'): Response {
  return Response.json({ event_id: eventId });
}

/** The homeserver's `M_LIMIT_EXCEEDED`, asking to wait {@link retryAfterMs} when it says. */
export function limited(retryAfterMs?: number): Response {
  return Response.json(
    { errcode: 'M_LIMIT_EXCEEDED', error: 'Too many requests', retry_after_ms: retryAfterMs },
    { status: 429 },
  );
}

/** A refusal that is not a rate limit. */
export function broken(): Response {
  return Response.json({ errcode: 'M_UNKNOWN', error: 'the wired is down' }, { status: 500 });
}
