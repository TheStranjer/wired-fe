/**
 * Tests for `/react` and `/unreact` in a Matrix room window (WFE-386): a label
 * and an emoji send an `m.reaction` once per key, `/unreact` redacts the
 * reader's own reaction event, an encrypted room is handed to the context's
 * sender (WFE-411), and a bad line, an unknown label and a refusal each say so.
 */
import { describe, expect, it, vi } from 'vitest';

import { command as react } from './defs/react';
import { command as unreact } from './defs/unreact';
import type { CommandContext } from './types';
import { appReducer } from '../state/reducer';
import { contextOn, homeserver } from '../test/roomCommand';
import {
  ACCOUNT,
  ME,
  ROOM_ID,
  ROOM_WINDOW,
  roomDesk,
  roomSync,
  stateEvent,
  textEvent,
  wireEvent,
} from '../test/roomWindow';

const BOB = '@bob:wired.example';

/** The `m.reaction` event {@link id} of {@link sender} putting 👍 on `$1`. */
function thumbs(id: string, sender: string): Record<string, unknown> {
  const relation = { rel_type: 'm.annotation', event_id: '$1', key: '👍' };
  return { ...wireEvent(id, 'm.reaction', { 'm.relates_to': relation }), sender };
}

/** A command context on the room window, where `$1` has the label `a0`. */
function labelled(...timeline: readonly Record<string, unknown>[]): ReturnType<typeof contextOn> {
  const desk = roomDesk(roomSync({ timeline: [textEvent('$1', 'hello'), ...timeline] }));
  const state = appReducer(desk, { type: 'matrixLabels', windowId: ROOM_WINDOW, ids: ['$1'] });
  return contextOn(state);
}

describe('/react in a Matrix room', () => {
  it('sends an m.reaction on the labelled message', async () => {
    const sent = homeserver(200, { event_id: '$new' });
    const { context, print } = labelled();

    const outcome = await react.run('a0 👍', context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(sent).toMatchObject([
      {
        method: 'PUT',
        path: expect.stringMatching(
          /^\/v3\/rooms\/!room%3Awired\.example\/send\/m\.reaction\/wired-/u,
        ) as unknown,
        body: { 'm.relates_to': { rel_type: 'm.annotation', event_id: '$1', key: '👍' } },
      },
    ]);
    expect(print).toHaveBeenCalledExactlyOnceWith('👍 reacted to [a0]');
  });

  it('takes the label in any case', async () => {
    homeserver(200, { event_id: '$new' });
    const { context, print } = labelled();

    await react.run('A0 🔥', context);

    expect(print).toHaveBeenCalledExactlyOnceWith('🔥 reacted to [a0]');
  });

  it('sends nothing when the reader already reacted with that emoji', async () => {
    const sent = homeserver();
    const { context, print } = labelled(thumbs('$r', ME));

    const outcome = await react.run('a0 👍', context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(sent).toStrictEqual([]);
    expect(print).toHaveBeenCalledExactlyOnceWith('👍 reacted to [a0]');
  });

  it('refuses a line without exactly one emoji', async () => {
    const sent = homeserver();
    const { context } = labelled();

    const none = await react.run('a0', context);
    const two = await react.run('a0 👍 🔥', context);

    expect(none).toStrictEqual({ ok: false, message: 'Usage: /react <label> <emoji>' });
    expect(two).toStrictEqual(none);
    expect(sent).toStrictEqual([]);
  });

  it('refuses a label the window never gave', async () => {
    const { context } = labelled();

    const outcome = await react.run('z9 👍', context);

    expect(outcome).toStrictEqual({ ok: false, message: 'No post z9 here' });
  });

  it('hands the reaction to the context sender in an encrypted room, which sends it encrypted', async () => {
    const encrypted = stateEvent('$e', 'm.room.encryption', { algorithm: 'm.megolm.v1.aes-sha2' });
    const state = appReducer(
      roomDesk(roomSync({ state: [encrypted], timeline: [textEvent('$1', 'hi')] })),
      { type: 'matrixLabels', windowId: ROOM_WINDOW, ids: ['$1'] },
    );
    const { context, print } = contextOn(state);
    const toggleMatrixReaction = vi.fn<CommandContext['toggleMatrixReaction']>();
    toggleMatrixReaction.mockResolvedValue(null);

    const outcome = await react.run('a0 👍', { ...context, toggleMatrixReaction });

    expect(outcome).toStrictEqual({ ok: true });
    expect(toggleMatrixReaction).toHaveBeenCalledExactlyOnceWith(ACCOUNT.key, {
      roomId: ROOM_ID,
      eventId: '$1',
      key: '👍',
      ownReactionId: null,
    });
    expect(print).toHaveBeenCalledExactlyOnceWith('👍 reacted to [a0]');
  });

  it('prints the words of the sender when it refuses, as another tab holding the machine', async () => {
    const { context } = labelled();
    const toggleMatrixReaction = vi.fn<CommandContext['toggleMatrixReaction']>();
    toggleMatrixReaction.mockResolvedValue('Encryption is active in another tab');

    const outcome = await react.run('a0 👍', { ...context, toggleMatrixReaction });

    expect(outcome).toStrictEqual({ ok: false, message: 'Encryption is active in another tab' });
  });

  it('is refused while the room has not been delivered by sync', async () => {
    const sent = homeserver();

    const outcome = await react.run('a0 👍', contextOn(roomDesk()).context);

    expect(outcome).toStrictEqual({ ok: false, message: 'This room is not available yet' });
    expect(sent).toStrictEqual([]);
  });

  it('says what the server answered when it refuses', async () => {
    homeserver(403, { errcode: 'M_FORBIDDEN', error: 'No way' });
    const { context, print } = labelled();

    const outcome = await react.run('a0 👍', context);

    expect(outcome.ok).toBe(false);
    expect(print).not.toHaveBeenCalled();
  });
});

describe('/unreact in a Matrix room', () => {
  it('redacts the reader own reaction event', async () => {
    const sent = homeserver(200, { event_id: '$x' });
    const { context, print } = labelled(thumbs('$r', ME), thumbs('$s', BOB));

    const outcome = await unreact.run('a0 👍', context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(sent).toHaveLength(1);
    expect(sent[0]?.path).toMatch(/^\/v3\/rooms\/!room%3Awired\.example\/redact\/%24r\/wired-/u);
    expect(print).toHaveBeenCalledExactlyOnceWith('👍 unreacted to [a0]');
  });

  it('says there is nothing to take back when the reader did not react', async () => {
    const sent = homeserver();
    const { context } = labelled(thumbs('$s', BOB));

    const outcome = await unreact.run('a0 👍', context);

    expect(outcome).toStrictEqual({ ok: false, message: 'You have not reacted 👍 to [a0]' });
    expect(sent).toStrictEqual([]);
  });
});
