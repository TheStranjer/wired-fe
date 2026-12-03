/**
 * Tests for the Matrix room timeline: new events from `/sync`, a gap, older
 * events from `/messages`, duplicates, and the 1,000-event cap.
 */
import { describe, expect, it } from 'vitest';

import { appendSync, prependHistory } from './matrixTimeline';
import { addLocalEcho } from './matrixTimelineEcho';
import { message, messages } from './matrixTimelineFixtures';
import { EMPTY_TIMELINE, MAX_TIMELINE_EVENTS } from './matrixTimelineTypes';

const NOT_LIMITED = { limited: false, prevBatch: undefined } as const;
const FULL_IDS = Array.from({ length: MAX_TIMELINE_EVENTS }, (_, i) => `$e${String(i)}`);

describe(appendSync, () => {
  it('appends events in order and keys them by id', () => {
    const one = appendSync(EMPTY_TIMELINE, { ...NOT_LIMITED, events: messages('$a', '$b') });
    const two = appendSync(one, { ...NOT_LIMITED, events: messages('$c') });

    expect(two.events).toStrictEqual(['$a', '$b', '$c']);
    expect(two.byId.get('$b')).toMatchObject({ state: 'sent', redacted: false, txnId: null });
    expect(two.gapBefore).toBeNull();
  });

  it('puts new events after the synced ones and before a local echo', () => {
    const one = appendSync(EMPTY_TIMELINE, { ...NOT_LIMITED, events: messages('$a') });
    const echoed = addLocalEcho(one, 't1', message('$x'));
    const two = appendSync(echoed, { ...NOT_LIMITED, events: messages('$b', '$c') });

    expect(two.events).toStrictEqual(['$a', '$b', '$c', 'local:t1']);
  });

  it('ignores an event it already holds', () => {
    const one = appendSync(EMPTY_TIMELINE, { ...NOT_LIMITED, events: messages('$a', '$b') });
    const two = appendSync(one, { ...NOT_LIMITED, events: messages('$b', '$c', '$c') });

    expect(two.events).toStrictEqual(['$a', '$b', '$c']);
  });

  it('keeps the old events and records the gap of a limited batch', () => {
    const one = appendSync(EMPTY_TIMELINE, { ...NOT_LIMITED, events: messages('$a') });
    const two = appendSync(one, { events: messages('$z'), limited: true, prevBatch: 's9' });

    expect(two.events).toStrictEqual(['$a', '$z']);
    expect(two.gapBefore).toBe('s9');
  });

  it('leaves the gap alone for a batch that is not limited or has no token', () => {
    const one = appendSync(EMPTY_TIMELINE, { ...NOT_LIMITED, events: messages('$a') });
    const gap = appendSync(one, { events: [], limited: true, prevBatch: 's9' });
    const plain = appendSync(gap, { events: messages('$b'), limited: false, prevBatch: 's10' });
    const bare = appendSync(plain, { events: messages('$c'), limited: true, prevBatch: null });

    expect(bare.gapBefore).toBe('s9');
  });

  it('takes the token of the first batch as the backToken, not a gap', () => {
    const first = appendSync(EMPTY_TIMELINE, {
      events: messages('$a'),
      limited: true,
      prevBatch: 's1',
    });
    const second = appendSync(first, { events: messages('$b'), limited: false, prevBatch: 's2' });

    expect(first.gapBefore).toBeNull();
    expect(first.backToken).toBe('s1');
    expect(second.backToken).toBe('s1');
  });

  it('drops the oldest events past the cap and pages them back with the batch token', () => {
    const full = appendSync(EMPTY_TIMELINE, { ...NOT_LIMITED, events: messages(...FULL_IDS) });
    const over = appendSync(full, {
      events: messages('$n1', '$n2'),
      limited: false,
      prevBatch: 's5',
    });

    expect(over.events).toHaveLength(MAX_TIMELINE_EVENTS);
    expect(over.events[0]).toBe('$e2');
    expect(over.events.at(-1)).toBe('$n2');
    expect(over.byId.has('$e0')).toBe(false);
    expect(over.backToken).toBe('s5');
  });

  it('keeps its backToken when the dropped events come with no token', () => {
    const full = appendSync(EMPTY_TIMELINE, {
      limited: true,
      prevBatch: 's1',
      events: messages(...FULL_IDS),
    });
    const over = appendSync(full, { ...NOT_LIMITED, events: messages('$n1') });

    expect(over.backToken).toBe('s1');
  });
});

describe('redactions in a synced batch', () => {
  const redaction = {
    event_id: '$r',
    type: 'm.room.redaction',
    sender: '@lain:wired.example',
    origin_server_ts: 2,
    content: { redacts: '$a', reason: 'spam' },
  };

  it('strips the message it removes, keeping the redaction as the reason', () => {
    const next = appendSync(EMPTY_TIMELINE, { ...NOT_LIMITED, events: [message('$a'), redaction] });

    expect(next.byId.get('$a')).toMatchObject({
      redacted: true,
      event: { content: {}, unsigned: { redacted_because: { content: { reason: 'spam' } } } },
    });
    expect(next.events).toStrictEqual(['$a', '$r']);
  });

  it('holds a message the server already redacted as redacted', () => {
    const event = {
      ...message('$a'),
      content: {},
      unsigned: { redacted_because: redaction },
    };
    const next = appendSync(EMPTY_TIMELINE, { ...NOT_LIMITED, events: [event] });

    expect(next.byId.get('$a')?.redacted).toBe(true);
  });
});

describe(prependHistory, () => {
  const held = appendSync(EMPTY_TIMELINE, { ...NOT_LIMITED, events: messages('$c', '$d') });

  it('puts older events first, oldest first, and keeps the end token', () => {
    const next = prependHistory(held, messages('$b', '$a'), 'p2');

    expect(next.events).toStrictEqual(['$a', '$b', '$c', '$d']);
    expect(next.byId.get('$a')?.state).toBe('sent');
    expect(next.backToken).toBe('p2');
  });

  it('stops at the first event it already holds', () => {
    const next = prependHistory(held, [message('$b'), message('$c'), message('$a')], 'p2');

    expect(next.events).toStrictEqual(['$b', '$c', '$d']);
  });

  it('records that nothing is older when the page has no end', () => {
    const next = prependHistory({ ...held, backToken: 'p1' }, [], null);

    expect(next.events).toStrictEqual(['$c', '$d']);
    expect(next.backToken).toBeNull();
  });

  it('fits a page into the cap, keeping the newest, and leaves the token', () => {
    const nearly = appendSync(EMPTY_TIMELINE, {
      limited: true,
      prevBatch: 's1',
      events: messages(...FULL_IDS.slice(1)),
    });
    const next = prependHistory(nearly, messages('$y', '$x'), 'p2');

    expect(next.events).toHaveLength(MAX_TIMELINE_EVENTS);
    expect(next.events[0]).toBe('$y');
    expect(next.byId.has('$x')).toBe(false);
    expect(next.backToken).toBe('s1');
  });
});
