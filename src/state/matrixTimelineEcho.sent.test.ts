/**
 * Tests for an echo confirmed by the event id its send was given (WFE-426):
 * the server's copy can come without `unsigned.transaction_id`, from `/sync`,
 * a gap fill or a history page, before or after the `PUT` answers.
 */
import { describe, expect, it } from 'vitest';

import { appendSync, fillGap, prependHistory } from './matrixTimeline';
import { addLocalEcho, confirmLocalEcho, failLocalEcho, markEchoSent } from './matrixTimelineEcho';
import { message, messages } from './matrixTimelineFixtures';
import { EMPTY_TIMELINE } from './matrixTimelineTypes';

const DRAFT = message('$x');
const NOT_LIMITED = { limited: false, prevBatch: undefined } as const;

describe('an echo confirmed by the event id its send was given', () => {
  const base = appendSync(EMPTY_TIMELINE, { ...NOT_LIMITED, events: messages('$a') });
  const echoed = addLocalEcho(base, 't1', DRAFT);
  const sent = markEchoSent(echoed, 't1', '$real');

  it('stays pending where it is until the copy comes', () => {
    expect(sent.events).toStrictEqual(['$a', 'local:t1']);
    expect(sent.byId.get('local:t1')?.state).toBe('pending');
    expect(sent.sentEvents.get('$real')).toBe('t1');
  });

  it('is replaced by a /sync copy without a txn id, in the server order', () => {
    const next = appendSync(sent, { ...NOT_LIMITED, events: messages('$b', '$real') });

    expect(next.events).toStrictEqual(['$a', '$b', '$real']);
    expect(next.byId.has('local:t1')).toBe(false);
    expect(next.byId.size).toBe(3);
    expect(next.pendingByTxn.size).toBe(0);
    expect(next.sentEvents.size).toBe(0);
  });

  it('goes at once when /sync brought the copy without a txn id first', () => {
    const synced = appendSync(echoed, { ...NOT_LIMITED, events: messages('$real') });
    const next = markEchoSent(synced, 't1', '$real');

    expect(synced.events).toStrictEqual(['$a', '$real', 'local:t1']);
    expect(next.events).toStrictEqual(['$a', '$real']);
    expect(next.byId.size).toBe(2);
    expect(next.pendingByTxn.size).toBe(0);
    expect(next.sentEvents.size).toBe(0);
  });

  it('is dropped by a gap fill or a history page, the copy keeping its place', () => {
    const gapped = appendSync(base, { limited: true, prevBatch: 'p5', events: messages('$z') });
    const waiting = markEchoSent(addLocalEcho(gapped, 't1', DRAFT), 't1', '$real');
    const filled = fillGap(waiting, messages('$c', '$real'), 'p6');
    const paged = prependHistory(waiting, messages('$real'), null);

    expect(filled.events).toStrictEqual(['$a', '$real', '$c', '$z']);
    expect(paged.events).toStrictEqual(['$real', '$a', '$z']);
    expect([filled.byId.has('local:t1'), paged.byId.has('local:t1')]).toStrictEqual([false, false]);
    expect([filled.pendingByTxn.size, paged.pendingByTxn.size]).toStrictEqual([0, 0]);
    expect([filled.sentEvents.size, paged.sentEvents.size]).toStrictEqual([0, 0]);
  });

  it('is still confirmed by a copy with its txn id, and the record of it goes', () => {
    const next = appendSync(sent, { ...NOT_LIMITED, events: [message('$real', 't1')] });

    expect(next.events).toStrictEqual(['$a', '$real']);
    expect(next.pendingByTxn.size).toBe(0);
    expect(next.sentEvents.size).toBe(0);
  });

  it('keeps the record of another echo when one is confirmed', () => {
    const two = markEchoSent(addLocalEcho(sent, 't2', DRAFT), 't2', '$two');
    const next = confirmLocalEcho(two, message('$real'));

    expect(next.events).toStrictEqual(['$a', '$real', 'local:t2']);
    expect(next.sentEvents).toStrictEqual(new Map([['$two', 't2']]));
  });

  it('changes nothing for a txn id with no echo, or one confirmed already', () => {
    const confirmed = appendSync(echoed, { ...NOT_LIMITED, events: [message('$real', 't1')] });

    expect(markEchoSent(echoed, 'nobody', '$real')).toBe(echoed);
    expect(markEchoSent(confirmed, 't1', '$real')).toBe(confirmed);
  });

  it('records a retried echo again, under the same txn id', () => {
    const failed = failLocalEcho(echoed, 't1', 'offline');
    const next = markEchoSent(addLocalEcho(failed, 't1', DRAFT), 't1', '$real');

    expect(next.sentEvents.get('$real')).toBe('t1');
    expect(confirmLocalEcho(next, message('$real')).events).toStrictEqual(['$a', '$real']);
  });
});
