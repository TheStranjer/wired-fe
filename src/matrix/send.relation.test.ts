/**
 * Tests for sending a Matrix reply and an edit (WFE-385): a reply shows a
 * pending echo that carries its relation, an edit is sent with no echo, and a
 * failed edit says why.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

import { sendText } from './send';
import { TARGET, answerSends, broken, sendDesk, sent } from '../test/matrixSend';
import { roomSync } from '../test/roomWindow';

describe('sending a relation', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sends a reply with its relation and shows it as a pending echo', async () => {
    const desk = sendDesk(roomSync({}));
    const seen = answerSends(sent());
    const relation = { kind: 'reply', eventId: '$a', userId: '@bob:wired.example' } as const;

    const result = await sendText(desk.context(), {
      ...TARGET,
      text: 'hi',
      msgtype: 'm.text',
      relation,
    });

    expect(result).toBeNull();
    expect(seen[0]?.body).toMatchObject({
      'm.relates_to': { 'm.in_reply_to': { event_id: '$a' } },
      'm.mentions': { user_ids: ['@bob:wired.example'] },
    });
    expect([...desk.timeline().byId.values()]).toMatchObject([
      { state: 'pending', event: { content: { body: 'hi' } } },
    ]);
  });

  it('sends an edit as an m.replace event and shows no echo of it', async () => {
    const desk = sendDesk(roomSync({}));
    const seen = answerSends(sent());

    const result = await sendText(desk.context(), {
      ...TARGET,
      text: 'new',
      msgtype: 'm.text',
      relation: { kind: 'edit', eventId: '$a' },
    });

    expect(result).toBeNull();
    expect(seen[0]?.body).toStrictEqual({
      msgtype: 'm.text',
      body: '* new',
      'm.new_content': { msgtype: 'm.text', body: 'new' },
      'm.relates_to': { rel_type: 'm.replace', event_id: '$a' },
    });
    expect(desk.timeline().events).toStrictEqual([]);
  });

  it('says why an edit failed', async () => {
    const desk = sendDesk(roomSync({}));
    answerSends(broken());

    const result = await sendText(desk.context(), {
      ...TARGET,
      text: 'new',
      msgtype: 'm.text',
      relation: { kind: 'edit', eventId: '$a' },
    });

    expect(result).toContain('the wired is down');
    expect(desk.timeline().events).toStrictEqual([]);
  });
});
