/**
 * Tests for sending a failed file again (WFE-388): `retrySend` keeps the
 * transaction id, uploads again only when the upload failed, hands a text
 * message to `retryText`, and has nothing to send for a message that did not
 * fail or a room that is not loaded. `fetch` is faked.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

import { sendText } from './send';
import { retrySend, sendFiles } from './sendFiles';
import { answerFiles, fileOf, uploaded } from '../test/matrixFiles';
import { TARGET, broken, sendDesk, sent, txnOf } from '../test/matrixSend';
import { ACCOUNT, roomSync } from '../test/roomWindow';

const FILES = [{ file: fileOf('lain.bin', 'application/zip'), description: '' }];

/** The transaction id of the one echo the desk's room holds. */
function onlyTxn(desk: ReturnType<typeof sendDesk>): string {
  return [...desk.timeline().pendingByTxn.keys()][0] ?? '';
}

describe(retrySend, () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('uploads again when the upload failed, and sends under the echo’s transaction id', async () => {
    const desk = sendDesk(roomSync({}));
    const calls = answerFiles({ uploads: [broken(), uploaded('a')], sends: [sent()] });
    await sendFiles(desk.context(), { ...TARGET, files: FILES });
    const txnId = onlyTxn(desk);

    const result = await retrySend(desk.context(), { ...TARGET, txnId });

    expect(result).toBeNull();
    expect(calls.filter((call) => call.kind === 'upload')).toHaveLength(2);
    expect(txnOf(calls.find((call) => call.kind === 'send'))).toBe(txnId);
    expect([...desk.timeline().byId.values()]).toMatchObject([
      { state: 'pending', failure: null, event: { content: { msgtype: 'm.file' } } },
    ]);
  });

  it('sends only the event again when the send failed: the file stays up', async () => {
    const desk = sendDesk(roomSync({}));
    const calls = answerFiles({ uploads: [uploaded('a')], sends: [broken(), sent()] });
    await sendFiles(desk.context(), { ...TARGET, files: FILES });
    const txnId = onlyTxn(desk);

    const result = await retrySend(desk.context(), { ...TARGET, txnId });
    const puts = calls.filter((call) => call.kind === 'send');

    expect(result).toBeNull();
    expect(calls.filter((call) => call.kind === 'upload')).toHaveLength(1);
    expect(puts.map(txnOf)).toStrictEqual([txnId, txnId]);
    expect(puts[1]?.body).toStrictEqual(puts[0]?.body);
  });

  it('keeps the failure on the echo when the retry fails too', async () => {
    const desk = sendDesk(roomSync({}));
    answerFiles({ uploads: [broken(), broken()] });
    await sendFiles(desk.context(), { ...TARGET, files: FILES });

    const result = await retrySend(desk.context(), { ...TARGET, txnId: onlyTxn(desk) });

    expect(result).toContain('the wired is down');
    expect([...desk.timeline().byId.values()]).toMatchObject([{ state: 'failed' }]);
  });

  it('sends a failed text message again as retryText does', async () => {
    const desk = sendDesk(roomSync({}));
    const calls = answerFiles({ sends: [broken(), sent()] });
    await sendText(desk.context(), { ...TARGET, text: 'hello', msgtype: 'm.text' });

    const result = await retrySend(desk.context(), { ...TARGET, txnId: onlyTxn(desk) });

    expect(result).toBeNull();
    expect(calls.filter((call) => call.kind === 'send')).toHaveLength(2);
  });

  it('has nothing to send for a file the server already confirmed', async () => {
    const desk = sendDesk(roomSync({}));
    answerFiles({ uploads: [uploaded('a')], sends: [broken()] });
    await sendFiles(desk.context(), { ...TARGET, files: FILES });
    const txnId = onlyTxn(desk);
    desk.dispatch(desk.confirm(txnId, '$1', 'lain.bin'));

    const result = await retrySend(desk.context(), { ...TARGET, txnId });

    expect(result).toBe('No failed message to send again');
  });

  it('refuses a room that is not loaded', async () => {
    const desk = sendDesk(roomSync({}));
    answerFiles({ uploads: [broken()] });
    await sendFiles(desk.context(), { ...TARGET, files: FILES });

    const result = await retrySend(desk.context(), {
      accountKey: ACCOUNT.key,
      roomId: '!other:wired.example',
      txnId: onlyTxn(desk),
    });

    expect(result).toBe('This room has not loaded yet, so nothing was sent');
  });
});
