/**
 * Tests for `/delete` on a Matrix message (WFE-385): it redacts, with the
 * reason when one is given; the account's own message always goes, another
 * user's only with the room's `redact` level; the server's refusal and a
 * deleted or unknown message are one line each.
 */
import { describe, expect, it } from 'vitest';

import { command } from './delete';
import { CREATED_BY_ME, OTHER, homeserver, levels } from '../../test/roomCommand';
import { contextFor, labelledDesk } from '../../test/roomLabels';
import { ME, textEvent, wireEvent } from '../../test/roomWindow';

const TIMELINE = [textEvent('$1', 'hello wired', OTHER), textEvent('$2', 'my own')];

/** The redact path of the event {@link id} in the test room, a transaction id after it. */
function redactPath(id: string): RegExp {
  return new RegExp(
    `^/v3/rooms/!room%3Awired.example/redact/${encodeURIComponent(id)}/[^/]+$`,
    'u',
  );
}

describe('/delete in a Matrix room window', () => {
  it('redacts the account’s own message, with the reason after the label', async () => {
    const sent = homeserver(200, { event_id: '$redaction' });
    const { context, print } = contextFor(labelledDesk({ timeline: TIMELINE }));

    const outcome = await command.run('a1 posted by mistake', context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(sent).toMatchObject([
      { method: 'PUT', path: expect.stringMatching(redactPath('$2')) as string },
    ]);
    expect(sent[0]?.body).toStrictEqual({ reason: 'posted by mistake' });
    expect(print).toHaveBeenCalledExactlyOnceWith('✗ deleted [a1]');
  });

  it('sends no reason when none is given', async () => {
    const sent = homeserver(200, { event_id: '$redaction' });
    const { context } = contextFor(labelledDesk({ timeline: TIMELINE }));

    await command.run('a1', context);

    expect(sent[0]?.body).toStrictEqual({});
  });

  it('redacts another user’s message when the room gives the account the power', async () => {
    const sent = homeserver(200, { event_id: '$redaction' });
    const { context } = contextFor(labelledDesk({ state: [CREATED_BY_ME], timeline: TIMELINE }));

    const outcome = await command.run('a0 off topic', context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(sent).toMatchObject([
      { path: expect.stringMatching(redactPath('$1')) as string, body: { reason: 'off topic' } },
    ]);
  });

  it('redacts another user’s message at the level the room sets for redact', async () => {
    const sent = homeserver(200, { event_id: '$redaction' });
    const state = [levels({ redact: 20, users: { [ME]: 20 } })];
    const { context } = contextFor(labelledDesk({ state, timeline: TIMELINE }));

    await command.run('a0', context);

    expect(sent).toHaveLength(1);
  });

  it('refuses another user’s message without the power, and sends nothing', async () => {
    const sent = homeserver(200, { event_id: '$redaction' });
    const { context, print } = contextFor(labelledDesk({ timeline: TIMELINE }));

    const outcome = await command.run('a0', context);

    expect(outcome).toStrictEqual({
      ok: false,
      message: "You can't delete [a0]: it is not yours and your power level is too low",
    });
    expect(sent).toStrictEqual([]);
    expect(print).not.toHaveBeenCalled();
  });

  it('lets the account delete its own message whatever the room asks for redact', async () => {
    const sent = homeserver(200, { event_id: '$redaction' });
    const state = [levels({ redact: 100, users: { [ME]: 0 } })];
    const { context } = contextFor(labelledDesk({ state, timeline: TIMELINE }));

    await command.run('a1', context);

    expect(sent).toHaveLength(1);
  });

  it('prints the server refusal as one line', async () => {
    homeserver(403, { errcode: 'M_FORBIDDEN', error: 'You may not' });
    const { context, print } = contextFor(labelledDesk({ timeline: TIMELINE }));

    const outcome = await command.run('a1', context);

    expect(outcome).toStrictEqual({
      ok: false,
      message: 'The server refused /delete: You may not',
    });
    expect(print).not.toHaveBeenCalled();
  });

  it('refuses a message that is already deleted', async () => {
    const redaction = wireEvent('$r', 'm.room.redaction', { redacts: '$2' });
    const { context } = contextFor(labelledDesk({ timeline: [...TIMELINE, redaction] }));

    const outcome = await command.run('a1', context);

    expect(outcome).toStrictEqual({ ok: false, message: '[a1] is already deleted' });
  });

  it('refuses a label without a message, and a line without a label', async () => {
    const { context } = contextFor(labelledDesk({ timeline: TIMELINE }));

    const unknown = await command.run('z9', context);
    const unnamed = await command.run('', context);

    expect(unknown).toStrictEqual({ ok: false, message: 'No message z9 here' });
    expect(unnamed).toStrictEqual({
      ok: false,
      message: 'Name a message to /delete, as in /delete a3',
    });
  });

  it('is refused for an account without a homeserver', async () => {
    const sent = homeserver(200, { event_id: '$redaction' });
    const state = labelledDesk({ timeline: TIMELINE });
    const { context } = contextFor({ ...state, profiles: new Map() });

    const outcome = await command.run('a1', context);

    expect(outcome).toStrictEqual({ ok: false, message: 'This room is not available yet' });
    expect(sent).toStrictEqual([]);
  });
});
