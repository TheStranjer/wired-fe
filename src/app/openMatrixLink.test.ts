/**
 * Tests for opening a Matrix link that was clicked (WFE-387): with an account
 * that has Matrix the link opens the room window it spells, placed as the click
 * says, and a room the account is not in is joined through the link's `via`
 * servers; with no such account nothing happens and the link stays the
 * browser's. The homeserver is served by MSW.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { openMatrixLink } from './openMatrixLink';
import type { MatrixLink } from '../lib/matrixLinks';
import { matrixSetup } from '../test/matrixSession';
import { ORIGIN } from '../test/refreshHarness';
import { server } from '../test/server';
import { windowId } from '../windows/model';

const ROOM = '!room:wired.example';
const CLIENT = `${ORIGIN}/_matrix/client/v3`;
const PLAIN = { button: 0, ctrlKey: false, metaKey: false, shiftKey: false };
const LINK: MatrixLink = { kind: 'room', id: ROOM, via: ['a.example'] };

/** Serve `joined_rooms` with {@link rooms}. */
function serveJoined(rooms: readonly string[]): void {
  server.use(http.get(`${CLIENT}/joined_rooms`, () => HttpResponse.json({ joined_rooms: rooms })));
}

describe(openMatrixLink, () => {
  it('opens the room window of a joined room for the account', async () => {
    serveJoined([ROOM]);
    const { deps, key } = matrixSetup();

    const opened = openMatrixLink(LINK, PLAIN, deps);

    expect(opened).toBe(true);

    await vi.waitFor(() => {
      expect(deps.getState().windows.activeId).toBe(
        windowId({ kind: 'room', accountKey: key, target: ROOM }),
      );
    });
  });

  it('places the window as the click says', async () => {
    serveJoined([ROOM]);
    const { deps, actions } = matrixSetup();

    openMatrixLink(LINK, { ...PLAIN, ctrlKey: true }, deps);

    await vi.waitFor(() => {
      expect(actions).toContainEqual(
        expect.objectContaining({ type: 'openPlaced', placement: 'float' }),
      );
    });
  });

  it('joins a room the account is not in through the servers of the link', async () => {
    serveJoined([]);
    const asked: string[] = [];
    server.use(
      http.post(`${CLIENT}/join/:room`, ({ request }) => {
        asked.push(new URL(request.url).search);
        return HttpResponse.json({ room_id: ROOM });
      }),
    );
    const { deps, key } = matrixSetup();

    openMatrixLink({ ...LINK, via: ['a.example', 'b.example'] }, PLAIN, deps);

    await vi.waitFor(() => {
      expect(deps.getState().windows.activeId).toBe(
        windowId({ kind: 'room', accountKey: key, target: ROOM }),
      );
    });

    expect(asked).toStrictEqual(['?via=a.example&via=b.example']);
  });

  it('opens nothing and leaves the link to the browser when no account has Matrix', () => {
    const { deps, actions } = matrixSetup(false);
    const before = actions.length;

    const opened = openMatrixLink(LINK, PLAIN, deps);

    expect(opened).toBe(false);
    expect(actions).toHaveLength(before);
  });
});
