/**
 * Tests for opening a Matrix hash route (decision 4, WFE-375): an alias is
 * resolved and then opened, a joined room opens as a room window `here`, a
 * room the account has not joined opens with a line saying so, an event is
 * highlighted with `/context` fetched only when the timeline lacks it, a
 * Matrix user prints one line, and a failed call prints why and opens nothing.
 * The homeserver is served by MSW.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { type MatrixRouteTarget, openMatrixRoute } from './openMatrixRoute';
import { matrixSessionFor } from '../../matrix/session';
import { bufferFor } from '../../state/selectors';
import { matrixSetup } from '../../test/matrixSession';
import { ORIGIN, statusLines } from '../../test/refreshHarness';
import { server } from '../../test/server';
import { windowId } from '../../windows/model';

const ROOM = '!room:wired.example';
const ROOM_WINDOW = windowId({ kind: 'room', accountKey: `${ORIGIN}#1`, target: ROOM });
const CLIENT = `${ORIGIN}/_matrix/client/v3`;

/** An event as `/context` lists it. */
function event(id: string): Record<string, unknown> {
  return {
    type: 'm.room.message',
    event_id: id,
    room_id: ROOM,
    sender: '@lain:wired.example',
    origin_server_ts: 1,
    content: { msgtype: 'm.text', body: id },
  };
}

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

/** Serve `/context` with the events `$1`, `$2` (the one asked for) and `$3`; the URLs asked are recorded. */
function serveContext(): string[] {
  const asked: string[] = [];
  server.use(
    http.get(`${CLIENT}/rooms/:room/context/:event`, ({ request }) => {
      asked.push(new URL(request.url).pathname + new URL(request.url).search);
      return HttpResponse.json({
        start: 'before',
        end: 'after',
        events_before: [event('$1')],
        event: event('$2'),
        events_after: [event('$3')],
        state: [],
      });
    }),
  );
  return asked;
}

describe(openMatrixRoute, () => {
  it('opens the room window of a joined room here and makes it the active window', async () => {
    serveJoined([ROOM]);
    const target = mount();

    await openMatrixRoute({ kind: 'matrixRoom', value: ROOM }, target);

    expect(target.getState().windows.activeId).toBe(ROOM_WINDOW);
    expect(bufferFor(target.getState(), ROOM_WINDOW).lines).toHaveLength(0);
  });

  it('opens a room version 12 id that has no server', async () => {
    serveJoined(['!opaque']);
    const target = mount();

    await openMatrixRoute({ kind: 'matrixRoom', value: '!opaque' }, target);

    expect(target.getState().windows.activeId).toBe(
      windowId({ kind: 'room', accountKey: target.session.accountKey, target: '!opaque' }),
    );
  });

  it('says in the window that a room the account has not joined is not joined', async () => {
    serveJoined(['!other:wired.example']);
    const target = mount();

    await openMatrixRoute({ kind: 'matrixRoom', value: ROOM, event: '$2' }, target);

    const lines = bufferFor(target.getState(), ROOM_WINDOW).lines.map((line) =>
      line.kind === 'system' ? line.text : '',
    );

    expect(target.getState().windows.activeId).toBe(ROOM_WINDOW);
    expect(lines).toStrictEqual([
      `You have not joined ${ROOM}. Joining a room is not available yet.`,
    ]);
    expect(target.getState().matrix.get(target.session.accountKey)?.focus.size ?? 0).toBe(0);
  });

  it('resolves an alias and opens the room it names', async () => {
    serveJoined([ROOM]);
    const asked: string[] = [];
    server.use(
      http.get(`${CLIENT}/directory/room/:alias`, ({ params }) => {
        asked.push(String(params['alias']));
        return HttpResponse.json({ room_id: ROOM, servers: ['wired.example'] });
      }),
    );
    const target = mount();

    await openMatrixRoute({ kind: 'matrixAlias', value: '#lain:wired.example' }, target);

    expect(asked).toStrictEqual(['#lain:wired.example']);
    expect(target.getState().windows.activeId).toBe(ROOM_WINDOW);
  });

  it('prints why an alias could not be resolved and opens nothing', async () => {
    server.use(
      http.get(`${CLIENT}/directory/room/:alias`, () =>
        HttpResponse.json(
          { errcode: 'M_NOT_FOUND', error: 'Room alias not found.' },
          { status: 404 },
        ),
      ),
    );
    const target = mount();

    await openMatrixRoute({ kind: 'matrixAlias', value: '#nope:wired.example' }, target);

    expect(statusLines(target.actions)).toStrictEqual([
      'Matrix error M_NOT_FOUND: Room alias not found.',
    ]);
    expect(target.getState().windows.activeId).toBe('status');
  });

  it('prints why the joined rooms could not be read and opens nothing', async () => {
    server.use(
      http.get(`${CLIENT}/joined_rooms`, () =>
        HttpResponse.json({ errcode: 'M_FORBIDDEN', error: 'No.' }, { status: 403 }),
      ),
    );
    const target = mount();

    await openMatrixRoute({ kind: 'matrixRoom', value: ROOM }, target);

    expect(statusLines(target.actions)).toStrictEqual(['Matrix error M_FORBIDDEN: No.']);
    expect(target.getState().windows.activeId).toBe('status');
  });

  it('fetches the events around a linked event the timeline lacks and highlights it', async () => {
    serveJoined([ROOM]);
    const asked = serveContext();
    const target = mount();

    await openMatrixRoute({ kind: 'matrixRoom', value: ROOM, event: '$2' }, target);

    const room = target.getState().matrix.get(target.session.accountKey);

    expect(asked).toStrictEqual([
      `/_matrix/client/v3/rooms/${encodeURIComponent(ROOM)}/context/%242?limit=20`,
    ]);
    expect(room?.rooms.get(ROOM)?.timeline.events).toStrictEqual(['$1', '$2', '$3']);
    expect(room?.focus.get(ROOM)).toBe('$2');
  });

  it('highlights a linked event the timeline already holds without asking for its context', async () => {
    serveJoined([ROOM]);
    const asked = serveContext();
    const target = mount();
    await openMatrixRoute({ kind: 'matrixRoom', value: ROOM, event: '$2' }, target);
    asked.length = 0;

    await openMatrixRoute({ kind: 'matrixRoom', value: ROOM, event: '$3' }, target);

    expect(asked).toStrictEqual([]);
    expect(target.getState().matrix.get(target.session.accountKey)?.focus.get(ROOM)).toBe('$3');
  });

  it('prints why the context could not be read', async () => {
    serveJoined([ROOM]);
    server.use(
      http.get(`${CLIENT}/rooms/:room/context/:event`, () =>
        HttpResponse.json({ errcode: 'M_NOT_FOUND', error: 'Event not found.' }, { status: 404 }),
      ),
    );
    const target = mount();

    await openMatrixRoute({ kind: 'matrixRoom', value: ROOM, event: '$2' }, target);

    expect(statusLines(target.actions)).toStrictEqual([
      'Matrix error M_NOT_FOUND: Event not found.',
    ]);
    expect(target.getState().windows.activeId).toBe(ROOM_WINDOW);
  });

  it('prints one line for a Matrix user', async () => {
    const target = mount();

    await openMatrixRoute({ kind: 'matrixUser', value: '@ally:x.example' }, target);

    expect(statusLines(target.actions)).toStrictEqual([
      'Matrix user @ally:x.example. Direct messages to Matrix users are not available yet.',
    ]);
  });
});
