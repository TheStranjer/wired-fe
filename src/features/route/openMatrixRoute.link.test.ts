/**
 * Tests for a Matrix route opened by a clicked link (WFE-387): a link that
 * names `via` servers joins a room the account is not in through them and then
 * opens it, a failed join prints why and opens nothing, a room the account is
 * in is not joined again, and the room window goes where the click placed it.
 * The homeserver is served by MSW.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { type MatrixRouteTarget, openMatrixRoute } from './openMatrixRoute';
import { matrixSessionFor } from '../../matrix/session';
import type { OpenAction } from '../../state/placement';
import type { AppAction } from '../../state/reducer';
import { bufferFor } from '../../state/selectors';
import { matrixSetup } from '../../test/matrixSession';
import { ORIGIN, statusLines } from '../../test/refreshHarness';
import { server } from '../../test/server';
import { windowId } from '../../windows/model';

const ROOM = '!room:wired.example';
const ROOM_WINDOW = windowId({ kind: 'room', accountKey: `${ORIGIN}#1`, target: ROOM });
const CLIENT = `${ORIGIN}/_matrix/client/v3`;

/** Lain with Matrix, the target that opens routes as her, and the actions it dispatched. */
function mount(): MatrixRouteTarget & {
  readonly actions: ReturnType<typeof matrixSetup>['actions'];
} {
  const made = matrixSetup();
  const session = matrixSessionFor(made.deps, made.key);
  if (session === null) {
    throw new Error('lain has no Matrix session');
  }
  return {
    session,
    dispatch: made.deps.dispatch,
    getState: made.deps.getState,
    actions: made.actions,
  };
}

/** Serve `joined_rooms` with {@link rooms}. */
function serveJoined(rooms: readonly string[]): void {
  server.use(http.get(`${CLIENT}/joined_rooms`, () => HttpResponse.json({ joined_rooms: rooms })));
}

/** Serve the join call, answering the room, and record the query of each request. */
function serveJoin(): string[] {
  const asked: string[] = [];
  server.use(
    http.post(`${CLIENT}/join/:room`, ({ request }) => {
      asked.push(new URL(request.url).search);
      return HttpResponse.json({ room_id: ROOM });
    }),
  );
  return asked;
}

describe('openMatrixRoute for a clicked link', () => {
  it('joins a room the account is not in through the servers of a link, then opens it', async () => {
    serveJoined([]);
    const asked = serveJoin();
    const target = { ...mount(), via: ['a.example', 'b.example:8448'] };

    await openMatrixRoute({ kind: 'matrixRoom', value: ROOM }, target);

    expect(asked).toStrictEqual(['?via=a.example&via=b.example%3A8448']);
    expect(target.getState().windows.activeId).toBe(ROOM_WINDOW);
    expect(bufferFor(target.getState(), ROOM_WINDOW).lines).toHaveLength(0);
  });

  it('prints why a link could not join the room and opens nothing', async () => {
    serveJoined([]);
    server.use(
      http.post(`${CLIENT}/join/:room`, () =>
        HttpResponse.json({ errcode: 'M_FORBIDDEN', error: 'No invite.' }, { status: 403 }),
      ),
    );
    const target = { ...mount(), via: [] };

    await openMatrixRoute({ kind: 'matrixRoom', value: ROOM }, target);

    expect(statusLines(target.actions)).toStrictEqual(['Matrix error M_FORBIDDEN: No invite.']);
    expect(target.getState().windows.activeId).toBe('status');
  });

  it('does not join a room the account is already in', async () => {
    serveJoined([ROOM]);
    const asked = serveJoin();
    const target = { ...mount(), via: ['a.example'] };

    await openMatrixRoute({ kind: 'matrixRoom', value: ROOM }, target);

    expect(asked).toStrictEqual([]);
    expect(target.getState().windows.activeId).toBe(ROOM_WINDOW);
  });

  it('puts the room window where the click placed it', async () => {
    serveJoined([ROOM]);
    const placed: string[] = [];
    const target = {
      ...mount(),
      place: (open: OpenAction): AppAction => {
        placed.push(open.ref.target ?? '');
        return { type: 'windows', action: open };
      },
    };

    await openMatrixRoute({ kind: 'matrixRoom', value: ROOM }, target);

    expect(placed).toStrictEqual([ROOM]);
    expect(target.getState().windows.activeId).toBe(ROOM_WINDOW);
  });
});
