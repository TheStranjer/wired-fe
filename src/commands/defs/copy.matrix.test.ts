/**
 * Tests for /copy in a Matrix room window (WFE-387): a labelled message copies
 * as `https://matrix.to/#/<roomId>/<eventId>?via=<own server>`; with no label
 * the room's permalink is copied, its canonical alias when it has one, else its
 * id; a label the room's messages never had is refused. The post commands'
 * own cases are in ./copy.test.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

import { command } from './copy';
import { appReducer } from '../../state/reducer';
import { contextOn } from '../../test/roomCommand';
import {
  ACCOUNT,
  ME,
  ROOM_ID,
  memberEvent,
  roomDesk,
  roomSync,
  stateEvent,
  textEvent,
} from '../../test/roomWindow';

const ALIAS = '#lain:wired.example';

/** The browser's clipboard, replaced by one that records what was written. */
function stubClipboard(): ReturnType<typeof vi.fn<(text: string) => Promise<void>>> {
  const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  return writeText;
}

/** The room window's state after a `/sync` of two messages and {@link state}. */
function desk(...state: readonly Record<string, unknown>[]): ReturnType<typeof roomDesk> {
  return roomDesk(
    roomSync({
      state: [memberEvent(ME, 'lain'), ...state],
      timeline: [textEvent('$1', 'one'), textEvent('$2', 'two')],
    }),
  );
}

describe('/copy in a Matrix room window', () => {
  const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard');

  afterEach(() => {
    if (original === undefined) {
      Reflect.deleteProperty(navigator, 'clipboard');
    } else {
      Object.defineProperty(navigator, 'clipboard', original);
    }
  });

  it('copies the permalink of a labelled message with its own server as via', async () => {
    const writeText = stubClipboard();
    const { context, print } = contextOn(desk());
    const link = `https://matrix.to/#/${ROOM_ID}/$2?via=wired.example`;

    const outcome = await command.run('a1', context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(writeText).toHaveBeenCalledWith(link);
    expect(print).toHaveBeenCalledWith(`copied ${link}`);
  });

  it('copies the room id permalink when the room has no canonical alias', async () => {
    const writeText = stubClipboard();
    const { context } = contextOn(desk());

    await command.run('', context);

    expect(writeText).toHaveBeenCalledWith(`https://matrix.to/#/${ROOM_ID}?via=wired.example`);
  });

  it('copies the canonical alias permalink when the room has one', async () => {
    const writeText = stubClipboard();
    const alias = stateEvent('$alias', 'm.room.canonical_alias', { alias: ALIAS });
    const { context } = contextOn(desk(alias));

    await command.run('', context);

    expect(writeText).toHaveBeenCalledWith(`https://matrix.to/#/${ALIAS}`);
  });

  it('copies the room id when the canonical alias was removed', async () => {
    const writeText = stubClipboard();
    const alias = stateEvent('$alias', 'm.room.canonical_alias', { alias: '' });
    const { context } = contextOn(desk(alias));

    await command.run('', context);

    expect(writeText).toHaveBeenCalledWith(`https://matrix.to/#/${ROOM_ID}?via=wired.example`);
  });

  it('copies the room id of a room that has not synced yet', async () => {
    const writeText = stubClipboard();
    const { context } = contextOn(roomDesk());

    await command.run('', context);

    expect(writeText).toHaveBeenCalledWith(`https://matrix.to/#/${ROOM_ID}?via=wired.example`);
  });

  it('leaves the via out when the account has no server in its Matrix id', async () => {
    const writeText = stubClipboard();
    const bare = { ...ACCOUNT, matrix: { userId: 'lain', deviceId: 'ABCDEFGHIJ' } };
    const state = appReducer(desk(), { type: 'accounts', accounts: [bare], activeKey: bare.key });
    const { context } = contextOn(state);

    await command.run('a0', context);

    expect(writeText).toHaveBeenCalledWith(`https://matrix.to/#/${ROOM_ID}/$1`);
  });

  it('refuses a label the room never gave', async () => {
    const writeText = stubClipboard();
    const { context } = contextOn(desk());

    const outcome = await command.run('z9', context);

    expect(outcome).toStrictEqual({ ok: false, message: 'No post z9 here' });
    expect(writeText).not.toHaveBeenCalled();
  });

  it('refuses a label in a room that has not synced yet', async () => {
    const { context } = contextOn(roomDesk());

    const outcome = await command.run('a0', context);

    expect(outcome).toStrictEqual({ ok: false, message: 'No post a0 here' });
  });
});
