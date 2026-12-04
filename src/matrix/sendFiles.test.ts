/**
 * Tests for sending files into a Matrix room (WFE-388): the event of each
 * file type, the alt text of an image, one echo per file shown while they go
 * up, the order of the calls, the local refusal of a file over the limit, the
 * retry under the same transaction id, and that an encrypted room is no longer
 * refused (WFE-395; its sends are in sendFiles.encrypted.test.ts). `fetch` is faked.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

import { sendFiles } from './sendFiles';
import { answerFiles, fileOf, limitOf, uploaded } from '../test/matrixFiles';
import { TARGET, broken, recordEchoes, sendDesk, sent, txnOf } from '../test/matrixSend';
import { roomSync, stateEvent } from '../test/roomWindow';

/** The `PUT .../send` calls among {@link calls}. */
function sends(calls: ReturnType<typeof answerFiles>): typeof calls {
  return calls.filter((call) => call.kind === 'send');
}

describe(sendFiles, () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sends one event per file with the type its content type says', async () => {
    const desk = sendDesk(roomSync({}));
    const calls = answerFiles({
      uploads: [uploaded('a'), uploaded('b'), uploaded('c'), uploaded('d')],
      sends: [sent(), sent(), sent(), sent()],
    });
    const files = [
      { file: fileOf('lain.png', 'image/png'), description: '' },
      { file: fileOf('clip.mp4', 'video/mp4'), description: '' },
      { file: fileOf('song.ogg', 'audio/ogg'), description: '' },
      { file: fileOf('notes.bin', ''), description: '' },
    ];

    const result = await sendFiles(desk.context(), { ...TARGET, files });

    expect(result).toBeNull();
    expect(sends(calls).map((call) => call.body)).toStrictEqual([
      {
        msgtype: 'm.image',
        body: 'lain.png',
        url: 'mxc://wired.example/a',
        info: { mimetype: 'image/png', size: 4 },
      },
      {
        msgtype: 'm.video',
        body: 'clip.mp4',
        url: 'mxc://wired.example/b',
        info: { mimetype: 'video/mp4', size: 4 },
      },
      {
        msgtype: 'm.audio',
        body: 'song.ogg',
        url: 'mxc://wired.example/c',
        info: { mimetype: 'audio/ogg', size: 4 },
      },
      { msgtype: 'm.file', body: 'notes.bin', url: 'mxc://wired.example/d', info: { size: 4 } },
    ]);
  });

  it('puts the alt text of an image in the body and keeps its name as filename', async () => {
    const desk = sendDesk(roomSync({}));
    const calls = answerFiles({ uploads: [uploaded('a')], sends: [sent()] });

    await sendFiles(desk.context(), {
      ...TARGET,
      files: [{ file: fileOf('lain.png', 'image/png'), description: 'a girl at a desk' }],
    });

    expect(sends(calls)[0]?.body).toMatchObject({
      msgtype: 'm.image',
      body: 'a girl at a desk',
      filename: 'lain.png',
    });
  });

  it('shows an echo per file at once, uploads and sends them in order, and keeps the echoes for sync', async () => {
    const desk = sendDesk(roomSync({}));
    const calls = answerFiles({
      uploads: [uploaded('a'), uploaded('b')],
      sends: [sent(), sent()],
    });

    await sendFiles(desk.context(), {
      ...TARGET,
      files: [
        { file: fileOf('one.bin', 'application/zip'), description: '' },
        { file: fileOf('two.bin', 'application/zip'), description: '' },
      ],
    });

    expect(calls.map((call) => call.kind)).toStrictEqual([
      'config',
      'upload',
      'send',
      'upload',
      'send',
    ]);
    expect(calls[1]).toMatchObject({
      path: '/_matrix/media/v3/upload',
      query: '?filename=one.bin',
    });
    expect([...desk.timeline().byId.values()]).toMatchObject([
      { state: 'pending', event: { content: { msgtype: 'm.file', body: 'one.bin' } } },
      { state: 'pending', event: { content: { msgtype: 'm.file', body: 'two.bin' } } },
    ]);
  });

  it('records the event id each send answered with on its echo, and only fails one that was refused', async () => {
    const desk = sendDesk(roomSync({}));
    const calls = answerFiles({
      uploads: [uploaded('a'), uploaded('b')],
      sends: [sent('$one'), broken()],
    });
    const { context, changes } = recordEchoes(desk);

    await sendFiles(context, {
      ...TARGET,
      files: [
        { file: fileOf('one.bin', ''), description: '' },
        { file: fileOf('two.bin', ''), description: '' },
      ],
    });
    const [first, second] = sends(calls).map((call) => txnOf(call));

    expect(changes.map((change) => change.kind)).toStrictEqual([
      'add',
      'add',
      'add',
      'sent',
      'add',
      'fail',
    ]);
    expect(changes[3]).toStrictEqual({ kind: 'sent', txnId: first, eventId: '$one' });
    expect(changes[5]).toMatchObject({ kind: 'fail', txnId: second });
    expect(desk.timeline().sentEvents).toStrictEqual(new Map([['$one', first]]));
  });

  it('refuses a room that has not loaded before anything goes up', async () => {
    const desk = sendDesk(roomSync({}));
    const calls = answerFiles({});

    const result = await sendFiles(desk.context(), {
      ...TARGET,
      roomId: '!unknown:wired.example',
      files: [{ file: fileOf('a.bin', ''), description: '' }],
    });

    expect(result).toBe('This room has not loaded yet, so nothing was sent');
    expect(calls).toStrictEqual([]);
  });

  it('no longer refuses an encrypted room: the file goes up, and the send fails without a machine', async () => {
    const encryption = stateEvent('$e', 'm.room.encryption', { algorithm: 'm.megolm.v1.aes-sha2' });
    const desk = sendDesk(roomSync({ state: [encryption] }));
    const calls = answerFiles({ uploads: [uploaded('a')] });

    const result = await sendFiles(desk.context(), {
      ...TARGET,
      files: [{ file: fileOf('a.bin', ''), description: '' }],
    });

    expect(result).toBeNull();
    expect(calls.map((call) => call.kind)).toStrictEqual(['config', 'upload']);
    expect([...desk.timeline().byId.values()]).toMatchObject([
      {
        state: 'failed',
        failure: "Encryption isn't ready, so nothing was sent to this encrypted room",
      },
    ]);
  });

  it('fails the echo of a file over the limit without uploading it', async () => {
    const desk = sendDesk(roomSync({}));
    const calls = answerFiles({ config: limitOf(3) });

    const result = await sendFiles(desk.context(), {
      ...TARGET,
      files: [{ file: fileOf('big.bin', ''), description: '' }],
    });

    const [entry] = [...desk.timeline().byId.values()];

    expect(result).toBeNull();
    expect(calls.map((call) => call.kind)).toStrictEqual(['config']);
    expect(entry?.state).toBe('failed');
    expect(entry?.failure).toContain('this server takes at most');
  });

  it('fails the echo when the upload fails, and goes on to the next file', async () => {
    const desk = sendDesk(roomSync({}));
    const calls = answerFiles({ uploads: [broken(), uploaded('b')], sends: [sent()] });

    await sendFiles(desk.context(), {
      ...TARGET,
      files: [
        { file: fileOf('one.bin', ''), description: '' },
        { file: fileOf('two.bin', ''), description: '' },
      ],
    });

    expect([...desk.timeline().byId.values()].map((entry) => entry.state)).toStrictEqual([
      'failed',
      'pending',
    ]);
    expect(sends(calls)).toHaveLength(1);
    expect(txnOf(sends(calls)[0])).not.toBe('');
  });
});
