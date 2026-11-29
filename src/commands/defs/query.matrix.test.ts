/**
 * Tests for /query with a Matrix user id (WFE-374): a joined room `m.direct`
 * lists for the user is opened and nothing is created; otherwise an encrypted
 * `trusted_private_chat` is created with the user invited, added to `m.direct`
 * with every other entry kept, and opened. An unknown user, any other
 * failure and an account without a Matrix identity each give one line, and a
 * fediverse handle or an account without Matrix keeps the old behaviour.
 */
import { describe, expect, it } from 'vitest';

import { initialAppState } from '../../state/appState';
import { appReducer } from '../../state/reducer';
import { roomOpen } from '../../state/roomWindow';
import {
  BOB,
  DIRECT_PATH,
  NEW_ROOM,
  contextOf,
  query,
  serve,
  withoutIdentity,
} from '../../test/matrixQuery';
import { ACCOUNT, ME, ROOM_ID } from '../../test/roomWindow';

describe('/query @user:server', () => {
  it('opens the joined room m.direct lists for the user and creates nothing', async () => {
    const sent = serve({ direct: { status: 200, body: { [BOB]: ['!gone:x', ROOM_ID] } } });
    const { context, dispatchWindows } = contextOf();

    const outcome = await query(BOB, context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(sent.map(({ method, path }) => `${method} ${path}`)).toStrictEqual([
      `GET ${DIRECT_PATH}`,
    ]);
    expect(dispatchWindows).toHaveBeenCalledExactlyOnceWith(roomOpen(ACCOUNT.key, ROOM_ID));
  });

  it('creates an encrypted direct room, records it in m.direct and opens it', async () => {
    const sent = serve({
      direct: { status: 404, body: { errcode: 'M_NOT_FOUND', error: 'none' } },
    });
    const { context, dispatchWindows } = contextOf();

    const outcome = await query(BOB, context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(sent).toStrictEqual([
      { method: 'GET', path: DIRECT_PATH, body: null },
      {
        method: 'POST',
        path: '/v3/createRoom',
        body: {
          preset: 'trusted_private_chat',
          is_direct: true,
          invite: [BOB],
          initial_state: [
            {
              type: 'm.room.encryption',
              state_key: '',
              content: { algorithm: 'm.megolm.v1.aes-sha2' },
            },
          ],
        },
      },
      { method: 'PUT', path: DIRECT_PATH, body: { [BOB]: [NEW_ROOM] } },
    ]);
    expect(dispatchWindows).toHaveBeenCalledExactlyOnceWith(roomOpen(ACCOUNT.key, NEW_ROOM));
  });

  it('keeps the other m.direct entries and the rooms already listed for the user', async () => {
    const before = { [BOB]: ['!left:x'], '@carol:x': ['!c:x'] };
    const sent = serve({ direct: { status: 200, body: before } });
    const { context } = contextOf();

    await query(BOB, context);

    expect(sent.at(-1)).toStrictEqual({
      method: 'PUT',
      path: DIRECT_PATH,
      body: { [BOB]: ['!left:x', NEW_ROOM], '@carol:x': ['!c:x'] },
    });
  });

  it('says the user is unknown when the invite finds no such user', async () => {
    serve({ create: { status: 404, body: { errcode: 'M_NOT_FOUND', error: 'no profile' } } });
    const { context, dispatchWindows } = contextOf();

    const outcome = await query(BOB, context);

    expect(outcome).toStrictEqual({ ok: false, message: `No Matrix user ${BOB}` });
    expect(dispatchWindows).not.toHaveBeenCalled();
  });

  it('words any other failure of the create as the status window does', async () => {
    serve({ create: { status: 500, body: { errcode: 'M_UNKNOWN', error: 'oops' } } });
    const { context } = contextOf();

    await expect(query(BOB, context)).resolves.toStrictEqual({
      ok: false,
      message: 'Matrix error M_UNKNOWN: oops',
    });
  });

  it('stops when m.direct cannot be read', async () => {
    const sent = serve({ direct: { status: 500, body: { errcode: 'M_UNKNOWN', error: 'down' } } });
    const { context } = contextOf();

    await expect(query(BOB, context)).resolves.toStrictEqual({
      ok: false,
      message: 'Matrix error M_UNKNOWN: down',
    });
    expect(sent).toHaveLength(1);
  });

  it('says so when m.direct cannot be written after the room was made', async () => {
    serve({ save: { status: 500, body: { errcode: 'M_UNKNOWN', error: 'full' } } });
    const { context, dispatchWindows } = contextOf();

    await expect(query(BOB, context)).resolves.toStrictEqual({
      ok: false,
      message: 'Matrix error M_UNKNOWN: full',
    });
    expect(dispatchWindows).not.toHaveBeenCalled();
  });

  it('is refused for an account whose Matrix identity is not known yet', async () => {
    const sent = serve({});
    const { context } = contextOf(withoutIdentity());

    await expect(query(BOB, context)).resolves.toStrictEqual({
      ok: false,
      message: 'Your Matrix account is not ready yet',
    });
    expect(sent).toStrictEqual([]);
  });

  it('keeps the fediverse behaviour for a fediverse handle on a Matrix account', async () => {
    const sent = serve({});
    const { context, dispatchWindows } = contextOf();

    await expect(query('@alice@other.example', context)).resolves.toStrictEqual({ ok: true });

    expect(sent).toStrictEqual([]);
    expect(dispatchWindows).toHaveBeenCalledExactlyOnceWith({
      type: 'open',
      ref: { kind: 'dm', accountKey: ACCOUNT.key, target: 'alice@other.example' },
      title: 'dm/alice@other.example',
    });
  });

  it('refuses a Matrix user id on an account without the matrix capability', async () => {
    const state = appReducer(initialAppState(), {
      type: 'accounts',
      accounts: [ACCOUNT],
      activeKey: ACCOUNT.key,
    });
    const { context } = contextOf(state);

    await expect(query(ME, context)).resolves.toStrictEqual({
      ok: false,
      message: 'Usage: /query <@handle>',
    });
  });
});
