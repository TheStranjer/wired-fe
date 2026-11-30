/**
 * Tests for posting into a room window (WFE-388): files go first, one event
 * each, and the text typed with them follows as a separate message; files
 * with no text send no caption, and an encrypted room's files go up encrypted
 * (WFE-395) while a machine that is not open keeps both from being sent. `fetch` is faked.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

import { postToRoom } from './roomPost';
import { answerFiles, fileOf, uploaded } from '../../test/matrixFiles';
import { sendDesk, sent } from '../../test/matrixSend';
import { ROOM_WINDOW, roomSync, stateEvent } from '../../test/roomWindow';

const FILES = [
  { file: fileOf('one.bin', 'application/zip'), description: '' },
  { file: fileOf('two.bin', 'application/zip'), description: '' },
];

/** Posts {@link draft} into the desk's room window. */
async function post(
  desk: ReturnType<typeof sendDesk>,
  draft: Parameters<typeof postToRoom>[0],
): Promise<string | null> {
  const win = desk.state().windows.windows.find((candidate) => candidate.id === ROOM_WINDOW);
  if (win === undefined) {
    throw new Error('no room window');
  }
  return await postToRoom(draft, win, { ...desk.context(), state: desk.state() });
}

describe(postToRoom, () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sends the files first and the caption after them as m.text', async () => {
    const desk = sendDesk(roomSync({}));
    const calls = answerFiles({
      uploads: [uploaded('a'), uploaded('b')],
      sends: [sent(), sent(), sent()],
    });

    const result = await post(desk, { text: 'look at these', files: FILES });

    expect(result).toBeNull();
    expect(calls.filter((call) => call.kind === 'send').map((call) => call.body)).toMatchObject([
      { msgtype: 'm.file', body: 'one.bin' },
      { msgtype: 'm.file', body: 'two.bin' },
      { msgtype: 'm.text', body: 'look at these' },
    ]);
  });

  it('sends no caption when no text was typed', async () => {
    const desk = sendDesk(roomSync({}));
    const calls = answerFiles({ uploads: [uploaded('a'), uploaded('b')], sends: [sent(), sent()] });

    await post(desk, { text: '  ', files: FILES });

    expect(calls.filter((call) => call.kind === 'send')).toHaveLength(2);
  });

  it('uploads the files of an encrypted room and sends nothing in plaintext, caption included', async () => {
    const encryption = stateEvent('$e', 'm.room.encryption', { algorithm: 'm.megolm.v1.aes-sha2' });
    const desk = sendDesk(roomSync({ state: [encryption] }));
    const calls = answerFiles({ uploads: [uploaded('a'), uploaded('b')] });

    const result = await post(desk, { text: 'secret', files: FILES });

    expect(result).toContain("Encryption isn't ready");
    expect(calls.map((call) => call.kind)).toStrictEqual(['config', 'upload', 'upload']);
  });

  it('sends plain text as before when the draft has no files', async () => {
    const desk = sendDesk(roomSync({}));
    const calls = answerFiles({ sends: [sent()] });

    await post(desk, { text: 'hello' });

    expect(calls.map((call) => call.kind)).toStrictEqual(['send']);
  });
});
