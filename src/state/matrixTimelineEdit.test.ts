/** Tests for redaction and for swapping an encrypted event for its clear form. */
import { describe, expect, it } from 'vitest';

import { appendSync } from './matrixTimeline';
import { applyRedaction, replaceDecrypted } from './matrixTimelineEdit';
import { message } from './matrixTimelineFixtures';
import { EMPTY_TIMELINE, type TimelineEvent } from './matrixTimelineTypes';

const REDACTION: TimelineEvent = {
  event_id: '$r',
  type: 'm.room.redaction',
  sender: '@lain:wired.example',
  origin_server_ts: 2,
  content: { redacts: '$a' },
};
const ENCRYPTED: TimelineEvent = {
  ...message('$a'),
  type: 'm.room.encrypted',
  content: { algorithm: 'm.megolm.v1.aes-sha2', ciphertext: 'x' },
};

function held(...events: TimelineEvent[]): ReturnType<typeof appendSync> {
  return appendSync(EMPTY_TIMELINE, { events, limited: false, prevBatch: undefined });
}

describe(applyRedaction, () => {
  it('marks the target redacted and drops its content', () => {
    const next = applyRedaction(held(message('$a'), message('$b')), REDACTION);

    expect(next.byId.get('$a')).toMatchObject({ redacted: true, event: { content: {} } });
    expect(next.byId.get('$b')?.redacted).toBe(false);
    expect(next.events).toStrictEqual(['$a', '$b']);
  });

  it('keeps the redaction, with its reason, as what removed the content', () => {
    const next = applyRedaction(held(message('$a')), {
      ...REDACTION,
      content: { redacts: '$a', reason: 'spam' },
    });

    expect(next.byId.get('$a')?.event.unsigned?.redacted_because).toStrictEqual({
      event_id: '$r',
      type: 'm.room.redaction',
      sender: '@lain:wired.example',
      origin_server_ts: 2,
      content: { redacts: '$a', reason: 'spam' },
    });
  });

  it('keeps the state key of a state event', () => {
    const state = { ...message('$a'), state_key: '' };
    const next = applyRedaction(held(state), REDACTION);

    expect(next.byId.get('$a')?.event.state_key).toBe('');
  });

  it('reads the target from the top-level redacts of an older room version', () => {
    const old = { ...REDACTION, content: {}, raw: { redacts: '$a' } };

    expect(applyRedaction(held(message('$a')), old).byId.get('$a')?.redacted).toBe(true);
  });

  it('leaves the timeline alone when the target is unknown or unnamed', () => {
    const timeline = held(message('$b'));

    expect(applyRedaction(timeline, REDACTION)).toBe(timeline);
    expect(applyRedaction(timeline, { ...REDACTION, content: { redacts: 7 } })).toBe(timeline);
    expect(applyRedaction(timeline, { ...REDACTION, content: {} })).toBe(timeline);
  });
});

describe(replaceDecrypted, () => {
  it('swaps the encrypted event for its clear form, in place', () => {
    const timeline = held(message('$z'), ENCRYPTED);
    const next = replaceDecrypted(timeline, '$a', message('$a', undefined, 'secret'));

    expect(next.events).toStrictEqual(['$z', '$a']);
    expect(next.byId.get('$a')?.event).toMatchObject({
      type: 'm.room.message',
      content: { body: 'secret' },
    });
  });

  it('takes the id it is given', () => {
    const clear = message('$other', undefined, 'secret');
    const next = replaceDecrypted(held(ENCRYPTED), '$a', clear);

    expect(next.byId.get('$a')?.event.event_id).toBe('$a');
  });

  it('leaves unknown and redacted events alone', () => {
    const timeline = held(ENCRYPTED);
    const clear = message('$other', undefined, 'secret');
    const redacted = applyRedaction(timeline, REDACTION);

    expect(replaceDecrypted(timeline, '$nope', clear)).toBe(timeline);
    expect(replaceDecrypted(redacted, '$a', clear)).toBe(redacted);
  });
});
