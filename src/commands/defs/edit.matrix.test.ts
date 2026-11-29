/**
 * Tests for `/edit` on a Matrix message (WFE-385): the account's own message
 * is replaced by the new text, an action stays an action, someone else's
 * message is refused without sending anything, and no text fills the command
 * line.
 */
import { describe, expect, it } from 'vitest';

import { command } from './edit';
import { OTHER } from '../../test/roomCommand';
import { contextFor, labelledDesk } from '../../test/roomLabels';
import { textEvent, wireEvent } from '../../test/roomWindow';

const TIMELINE = [textEvent('$1', 'hello wired', OTHER), textEvent('$2', 'my own')];

describe('/edit in a Matrix room window', () => {
  it('replaces the account’s own message with the new text', async () => {
    const { context, post } = contextFor(labelledDesk({ timeline: TIMELINE }));

    const outcome = await command.run('a1 fixed it', context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(post).toHaveBeenCalledExactlyOnceWith({
      text: 'fixed it',
      relation: { kind: 'edit', eventId: '$2' },
    });
  });

  it('keeps an action an action', async () => {
    const emote = wireEvent('$3', 'm.room.message', { msgtype: 'm.emote', body: 'waves' });
    const { context, post } = contextFor(labelledDesk({ timeline: [emote] }));

    await command.run('a0 waves hard', context);

    expect(post).toHaveBeenCalledExactlyOnceWith({
      text: 'waves hard',
      relation: { kind: 'edit', eventId: '$3' },
      emote: true,
    });
  });

  it('refuses another user’s message and sends nothing', async () => {
    const { context, post } = contextFor(labelledDesk({ timeline: TIMELINE }));

    const outcome = await command.run('a0 mine now', context);

    expect(outcome).toStrictEqual({ ok: false, message: 'You can only edit your own messages' });
    expect(post).not.toHaveBeenCalled();
  });

  it('fills the command line when there is no text', async () => {
    const { context, post, setInput } = contextFor(labelledDesk({ timeline: TIMELINE }));

    const outcome = await command.run('a1', context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(setInput).toHaveBeenCalledExactlyOnceWith('/edit a1 ');
    expect(post).not.toHaveBeenCalled();
  });

  it('fails with what the room refused the edit with', async () => {
    const { context } = contextFor(labelledDesk({ timeline: TIMELINE }), 'the wired is down');

    const outcome = await command.run('a1 fixed it', context);

    expect(outcome).toStrictEqual({ ok: false, message: 'the wired is down' });
  });
});
