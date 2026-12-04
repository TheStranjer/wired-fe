/**
 * Tests for sending a failed message again (WFE-371): `retryText` uses the
 * same transaction id, so the server de-duplicates; the echo is pending
 * meanwhile, records the event id when the retry goes through, and is failed
 * again when the retry fails; there is nothing to send
 * for an unknown or not failed transaction; a room that is not loaded is refused.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

import { retryText, sendText } from './send';
import {
  TARGET,
  answerSends,
  broken,
  recordEchoes,
  sendDesk,
  sent,
  txnOf,
} from '../test/matrixSend';
import { roomSync, stateEvent } from '../test/roomWindow';

describe(retryText, () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sends a failed message again under the same transaction id', async () => {
    const desk = sendDesk(roomSync({}));
    const seen = answerSends(broken(), sent());
    await sendText(desk.context(), { ...TARGET, text: 'hello', msgtype: 'm.text' });
    const txnId = txnOf(seen[0]);

    const result = await retryText(desk.context(), { ...TARGET, txnId });

    expect(result).toBeNull();
    expect(seen).toHaveLength(2);
    expect(txnOf(seen[1])).toBe(txnId);
    expect(seen[1]?.body).toStrictEqual(seen[0]?.body);
  });

  it('records the event id of a retry that goes through, under the same transaction id', async () => {
    const desk = sendDesk(roomSync({}));
    const seen = answerSends(broken(), sent('$again'));
    await sendText(desk.context(), { ...TARGET, text: 'hello', msgtype: 'm.text' });
    const txnId = txnOf(seen[0]);
    const { context, changes } = recordEchoes(desk);

    await retryText(context, { ...TARGET, txnId });

    expect(changes).toMatchObject([
      { kind: 'add', txnId },
      { kind: 'sent', txnId, eventId: '$again' },
    ]);
    expect(desk.timeline().sentEvents.get('$again')).toBe(txnId);
  });

  it('shows the same echo pending again, not a second one', async () => {
    const desk = sendDesk(roomSync({}));
    const seen = answerSends(broken(), sent());
    await sendText(desk.context(), { ...TARGET, text: 'hello', msgtype: 'm.text' });

    await retryText(desk.context(), { ...TARGET, txnId: txnOf(seen[0]) });

    expect([...desk.timeline().byId.values()]).toMatchObject([{ state: 'pending', failure: null }]);
    expect(desk.timeline().events).toHaveLength(1);
  });

  it('fails the echo again when the retry fails too', async () => {
    const desk = sendDesk(roomSync({}));
    const seen = answerSends(broken(), broken());
    await sendText(desk.context(), { ...TARGET, text: 'hello', msgtype: 'm.text' });

    const result = await retryText(desk.context(), { ...TARGET, txnId: txnOf(seen[0]) });

    expect(result).toContain('the wired is down');
    expect([...desk.timeline().byId.values()]).toMatchObject([{ state: 'failed' }]);
  });

  it('has nothing to send for an unknown transaction or one that did not fail', async () => {
    const desk = sendDesk(roomSync({}));
    const seen = answerSends(sent());
    await sendText(desk.context(), { ...TARGET, text: 'hello', msgtype: 'm.text' });

    const unknown = await retryText(desk.context(), { ...TARGET, txnId: 'nope' });
    const pending = await retryText(desk.context(), { ...TARGET, txnId: txnOf(seen[0]) });

    expect([unknown, pending]).toStrictEqual([
      'No failed message to send again',
      'No failed message to send again',
    ]);
    expect(seen).toHaveLength(1);
  });

  it('refuses a room that has not been synced', async () => {
    const desk = sendDesk(roomSync({}));

    const result = await retryText(desk.context(), {
      ...TARGET,
      roomId: '!other:wired.example',
      txnId: 'x',
    });

    expect(result).toBe('This room has not loaded yet, so nothing was sent');
  });

  it('finds no failed message to send again in an encrypted room', async () => {
    const encryption = stateEvent('$e', 'm.room.encryption', { algorithm: 'm.megolm.v1.aes-sha2' });
    const desk = sendDesk(roomSync({ state: [encryption] }));

    const result = await retryText(desk.context(), { ...TARGET, txnId: 'x' });

    expect(result).toBe('No failed message to send again');
  });
});
