/**
 * Tests for `/reply` on a Matrix message (WFE-385): the label names a message
 * of the focused room, the reply goes out as a draft that answers it and names
 * its sender, no text fills the command line, and a missing, unknown or
 * deleted message is refused in one line.
 */
import { describe, expect, it } from 'vitest';

import { command } from './reply';
import { OTHER } from '../../test/roomCommand';
import { contextFor, labelledDesk } from '../../test/roomLabels';
import { ME, textEvent, wireEvent } from '../../test/roomWindow';

const TIMELINE = [textEvent('$1', 'hello wired', OTHER), textEvent('$2', 'my own')];

describe('/reply in a Matrix room window', () => {
  it('sends the text as an answer to the message and names its sender', async () => {
    const { context, post } = contextFor(labelledDesk({ timeline: TIMELINE }));

    const outcome = await command.run('a0 hi bob', context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(post).toHaveBeenCalledExactlyOnceWith({
      text: 'hi bob',
      relation: { kind: 'reply', eventId: '$1', userId: OTHER },
    });
  });

  it('reads the label in any case', async () => {
    const { context, post } = contextFor(labelledDesk({ timeline: TIMELINE }));

    await command.run('A1 yes', context);

    expect(post).toHaveBeenCalledExactlyOnceWith({
      text: 'yes',
      relation: { kind: 'reply', eventId: '$2', userId: ME },
    });
  });

  it('fills the command line when there is no text, and sends nothing', async () => {
    const { context, post, setInput } = contextFor(labelledDesk({ timeline: TIMELINE }));

    const outcome = await command.run('a0', context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(setInput).toHaveBeenCalledExactlyOnceWith('/reply a0 ');
    expect(post).not.toHaveBeenCalled();
  });

  it('fails with what the room refused the reply with', async () => {
    const { context } = contextFor(labelledDesk({ timeline: TIMELINE }), 'the wired is down');

    const outcome = await command.run('a0 hi', context);

    expect(outcome).toStrictEqual({ ok: false, message: 'the wired is down' });
  });

  it('asks for a message when no label is given', async () => {
    const { context, post } = contextFor(labelledDesk({ timeline: TIMELINE }));

    const outcome = await command.run('hello there', context);

    expect(outcome).toStrictEqual({
      ok: false,
      message: 'Name a message to /reply, as in /reply a3',
    });
    expect(post).not.toHaveBeenCalled();
  });

  it('refuses a label no message has', async () => {
    const { context } = contextFor(labelledDesk({ timeline: TIMELINE }));

    const outcome = await command.run('z9 hi', context);

    expect(outcome).toStrictEqual({ ok: false, message: 'No message z9 here' });
  });

  it('refuses a message that was deleted', async () => {
    const redaction = wireEvent('$r', 'm.room.redaction', { redacts: '$1' });
    const { context, post } = contextFor(labelledDesk({ timeline: [...TIMELINE, redaction] }));

    const outcome = await command.run('a0 hi', context);

    expect(outcome).toStrictEqual({ ok: false, message: '[a0] is already deleted' });
    expect(post).not.toHaveBeenCalled();
  });

  it('refuses a room that has not been synced', async () => {
    const { context } = contextFor(labelledDesk({ timeline: TIMELINE }));
    const bare = { ...context, state: { ...context.state, matrix: new Map() } };

    const outcome = await command.run('a0 hi', bare);

    expect(outcome).toStrictEqual({ ok: false, message: 'This room is not available yet' });
  });
});
