/**
 * Tests for sending a text message into a Matrix room (WFE-371): the echo
 * shown at once and replaced when `/sync` confirms it, by its txn id or by the
 * event id the `PUT` answered with (WFE-426), a failure marked on the echo, `m.emote`, Markdown as HTML, and the refusals (an encrypted room, a
 * room not loaded, no session). `fetch` is faked. The rate limit is in
 * send.limit.test.ts and the retry in send.retry.test.ts.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

import { sendText } from './send';
import {
  TARGET,
  answerSends,
  broken,
  recordEchoes,
  sendDesk,
  sent,
  txnOf,
} from '../test/matrixSend';
import { MATRIX_PROFILE } from '../test/matrixSession';
import { ACCOUNT, roomSync, roomSynced, stateEvent, textEvent } from '../test/roomWindow';

/** The path of a send in the test room, with the transaction id left to the caller. */
const SEND_PATH = '/_matrix/client/v3/rooms/!room%3Awired.example/send/m.room.message/';

/** The state event that makes a room encrypted. */
const ENCRYPTION = stateEvent('$e', 'm.room.encryption', { algorithm: 'm.megolm.v1.aes-sha2' });

describe(sendText, () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('puts the message under a transaction id and shows a pending echo from the account', async () => {
    const desk = sendDesk(roomSync({}));
    const seen = answerSends(sent());

    const result = await sendText(desk.context(), { ...TARGET, text: 'hello', msgtype: 'm.text' });
    const [call] = seen;

    expect(result).toBeNull();
    expect(call).toStrictEqual({
      method: 'PUT',
      path: `${SEND_PATH}${txnOf(call)}`,
      body: { msgtype: 'm.text', body: 'hello' },
    });
    expect([...desk.timeline().byId.values()]).toMatchObject([
      { state: 'pending', event: { sender: '@lain:wired.example', content: { body: 'hello' } } },
    ]);
  });

  it('keeps the echo until sync confirms it, then the server copy takes its place', async () => {
    const desk = sendDesk(roomSync({}));
    const seen = answerSends(sent());
    await sendText(desk.context(), { ...TARGET, text: 'hello', msgtype: 'm.text' });
    const txnId = txnOf(seen[0]);

    expect(desk.timeline().pendingByTxn.has(txnId)).toBe(true);

    desk.dispatch(desk.confirm(txnId, '$1', 'hello'));

    expect(desk.timeline().events).toStrictEqual(['$1']);
    expect(desk.timeline().pendingByTxn.size).toBe(0);
    expect(desk.timeline().byId.get('$1')?.state).toBe('sent');
  });

  it('records the event id the PUT answered with, so a /sync copy without a txn id replaces the echo', async () => {
    const desk = sendDesk(roomSync({}));
    const seen = answerSends(sent('$put'));
    const { context, changes } = recordEchoes(desk);
    await sendText(context, { ...TARGET, text: 'hello', msgtype: 'm.text' });
    const txnId = txnOf(seen[0]);

    expect(changes.map((change) => change.kind)).toStrictEqual(['add', 'sent']);
    expect(changes[1]).toStrictEqual({ kind: 'sent', txnId, eventId: '$put' });
    expect(desk.timeline().events).toStrictEqual([`local:${txnId}`]);

    desk.dispatch(roomSynced(roomSync({ timeline: [textEvent('$put', 'hello')] })));

    expect(desk.timeline()).toMatchObject({
      events: ['$put'],
      pendingByTxn: new Map(),
      sentEvents: new Map(),
    });
  });

  it('marks the echo failed when the send fails, and says why', async () => {
    const desk = sendDesk(roomSync({}));
    answerSends(broken());
    const { context, changes } = recordEchoes(desk);

    const result = await sendText(context, { ...TARGET, text: 'hello', msgtype: 'm.text' });

    expect(result).toContain('the wired is down');
    expect(changes.map((change) => change.kind)).toStrictEqual(['add', 'fail']);
    expect([...desk.timeline().byId.values()]).toMatchObject([
      { state: 'failed', failure: result },
    ]);
  });

  it('sends an action as m.emote', async () => {
    const desk = sendDesk(roomSync({}));
    const seen = answerSends(sent());

    await sendText(desk.context(), { ...TARGET, text: 'waves', msgtype: 'm.emote' });

    expect(seen[0]?.body).toStrictEqual({ msgtype: 'm.emote', body: 'waves' });
  });

  it('adds the HTML of Markdown, escaped, and keeps the text as the body', async () => {
    const desk = sendDesk(roomSync({}));
    const seen = answerSends(sent());

    await sendText(desk.context(), { ...TARGET, text: '**hi** <b>', msgtype: 'm.text' });

    expect(seen[0]?.body).toStrictEqual({
      msgtype: 'm.text',
      body: '**hi** <b>',
      format: 'org.matrix.custom.html',
      formatted_body: '<strong>hi</strong> &lt;b&gt;',
    });
  });

  it('sends no HTML for plain text', async () => {
    const desk = sendDesk(roomSync({}));
    const seen = answerSends(sent());

    await sendText(desk.context(), { ...TARGET, text: '/literal slash', msgtype: 'm.text' });

    expect(seen[0]?.body).toStrictEqual({ msgtype: 'm.text', body: '/literal slash' });
  });

  it('fails the echo of an encrypted room whose machine is not open: nothing is sent', async () => {
    const desk = sendDesk(roomSync({ state: [ENCRYPTION] }));
    const seen = answerSends();

    const result = await sendText(desk.context(), { ...TARGET, text: 'secret', msgtype: 'm.text' });

    expect(result).toBe("Encryption isn't ready, so nothing was sent to this encrypted room");
    expect(seen).toStrictEqual([]);
    expect([...desk.timeline().byId.values()]).toMatchObject([{ state: 'failed' }]);
  });

  it('refuses a room that has not been synced', async () => {
    const desk = sendDesk(roomSync({}));
    const seen = answerSends();

    const result = await sendText(desk.context(), {
      accountKey: ACCOUNT.key,
      roomId: '!other:wired.example',
      text: 'hello',
      msgtype: 'm.text',
    });

    expect(result).toBe('This room has not loaded yet, so nothing was sent');
    expect(seen).toStrictEqual([]);
  });

  it('refuses when the account has no Matrix session any more', async () => {
    const desk = sendDesk(roomSync({}));
    const { capabilities } = MATRIX_PROFILE;
    desk.dispatch({
      type: 'profile',
      profile: { ...MATRIX_PROFILE, capabilities: { ...capabilities, matrix: null } },
    });
    const seen = answerSends();

    const result = await sendText(desk.context(), { ...TARGET, text: 'hello', msgtype: 'm.text' });

    expect(result).toBe('Not logged in. Type /connect');
    expect(seen).toStrictEqual([]);
  });

  it('runs through the refresh deps the context carries', async () => {
    const desk = sendDesk(roomSync({}));
    const seen = answerSends(sent());
    const refresh = { refresher: null, dispatch: desk.dispatch, getState: desk.state };

    const result = await sendText(
      { ...desk.context(), refresh },
      { ...TARGET, text: 'hello', msgtype: 'm.text' },
    );

    expect(result).toBeNull();
    expect(seen).toHaveLength(1);
  });
});
