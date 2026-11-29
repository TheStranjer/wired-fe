/**
 * Tests for reading the events the verification module looks at (WFE-393): the
 * header of an event given as JSON text, and which events belong to a
 * verification, including the room message that asks for one.
 */
import { describe, expect, it } from 'vitest';

import { headerOf, isVerificationEvent } from './verificationEvents';

describe(headerOf, () => {
  it('reads the type, the sender and the content', () => {
    const json = JSON.stringify({
      type: 'm.key.verification.start',
      sender: '@bob:x',
      content: { a: 1 },
    });

    expect(headerOf(json)).toStrictEqual({
      type: 'm.key.verification.start',
      sender: '@bob:x',
      content: { a: 1 },
    });
  });

  it('gives an event without content an empty one', () => {
    expect(headerOf('{"type":"t","sender":"@a:x"}')?.content).toStrictEqual({});
  });

  it.each(['not json', '[]', '{"type":"t"}', '{"type":1,"sender":"@a:x"}'])(
    'is null for %s',
    (json) => {
      expect(headerOf(json)).toBeNull();
    },
  );
});

describe(isVerificationEvent, () => {
  it.each([
    ['m.key.verification.ready', {}, true],
    ['m.room.message', { msgtype: 'm.key.verification.request' }, true],
    ['m.room.message', { msgtype: 'm.text' }, false],
    ['m.room.message', {}, false],
    ['m.room_key', {}, false],
  ] as const)('%s with %j: %s', (type, content, verification) => {
    expect(isVerificationEvent({ type, sender: '@a:x', content })).toBe(verification);
  });
});
