/** Tests `toggleReaction`: a toggle sends `m.reaction`, the next one redacts it. */
import { describe, expect, it } from 'vitest';

import { toggleReaction } from './reactions';
import { MATRIX_SESSION, answerMatrix } from '../../test/matrixCalls';
import eventId from '../fixtures/matrix/event_id.json';
import redaction from '../fixtures/matrix/redaction.json';

const ROOM = '!room:example.com';

describe(toggleReaction, () => {
  it('sends an annotation when the viewer has not reacted', async () => {
    const calls = answerMatrix(eventId);

    const result = await toggleReaction(MATRIX_SESSION, {
      roomId: ROOM,
      eventId: '$target:example.com',
      key: '👍',
      ownReactionId: null,
    });

    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe('PUT');
    expect(calls[0]?.path).toMatch(
      /^\/v3\/rooms\/!room%3Aexample\.com\/send\/m\.reaction\/wired-/u,
    );
    expect(calls[0]?.body).toStrictEqual({
      'm.relates_to': { rel_type: 'm.annotation', event_id: '$target:example.com', key: '👍' },
    });
    expect(result).toStrictEqual({ ok: true, value: '$YUwRidLecu:example.com' });
  });

  it('redacts the own reaction event when there is one', async () => {
    const calls = answerMatrix(redaction);

    const result = await toggleReaction(MATRIX_SESSION, {
      roomId: ROOM,
      eventId: '$target:example.com',
      key: '👍',
      ownReactionId: '$mine:example.com',
    });

    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe('PUT');
    expect(calls[0]?.path).toMatch(
      /^\/v3\/rooms\/!room%3Aexample\.com\/redact\/%24mine%3Aexample\.com\/wired-/u,
    );
    expect(result).toStrictEqual({ ok: true, value: '$YUwQidLecu:example.com' });
  });
});
