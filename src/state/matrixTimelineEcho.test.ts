/**
 * Tests for local echo: add, confirm by transaction id, fail and retry. The
 * confirmation by the event id a send was given is in
 * matrixTimelineEcho.sent.test.ts.
 */
import { describe, expect, it } from 'vitest';

import { appendSync, fillGap, prependHistory } from './matrixTimeline';
import { addLocalEcho, confirmLocalEcho, failLocalEcho } from './matrixTimelineEcho';
import { message, messages } from './matrixTimelineFixtures';
import { EMPTY_TIMELINE, MAX_TIMELINE_EVENTS } from './matrixTimelineTypes';

const DRAFT = message('$x');
const NOT_LIMITED = { limited: false, prevBatch: undefined } as const;

describe('local echo', () => {
  it('shows the event at once as pending', () => {
    const base = appendSync(EMPTY_TIMELINE, { ...NOT_LIMITED, events: messages('$a') });
    const next = addLocalEcho(base, 't1', DRAFT);

    expect(next.events).toStrictEqual(['$a', 'local:t1']);
    expect(next.pendingByTxn.get('t1')).toBe('local:t1');
    expect(next.byId.get('local:t1')).toMatchObject({
      state: 'pending',
      txnId: 't1',
      failure: null,
    });
  });

  it('replaces the echo with the server copy', () => {
    const echoed = addLocalEcho(EMPTY_TIMELINE, 't1', DRAFT);
    const next = appendSync(echoed, {
      ...NOT_LIMITED,
      events: [message('$real', 't1'), message('$b')],
    });

    expect(next.events).toStrictEqual(['$real', '$b']);
    expect(next.byId.has('local:t1')).toBe(false);
    expect(next.byId.get('$real')).toMatchObject({ state: 'sent', txnId: null });
    expect(next.pendingByTxn.size).toBe(0);
  });

  it('confirms an echo directly, and leaves other events alone', () => {
    const echoed = addLocalEcho(EMPTY_TIMELINE, 't1', DRAFT);

    expect(confirmLocalEcho(echoed, message('$a'))).toBe(echoed);
    expect(confirmLocalEcho(echoed, message('$a', 'other'))).toBe(echoed);
    expect(confirmLocalEcho(echoed, message('$a', 't1')).events).toStrictEqual(['$a']);
  });

  it('drops the echo when the timeline holds the server copy already', () => {
    const held = appendSync(EMPTY_TIMELINE, { ...NOT_LIMITED, events: messages('$a') });
    const echoed = addLocalEcho(held, 't1', DRAFT);
    const next = confirmLocalEcho(echoed, message('$a', 't1'));

    expect(next.events).toStrictEqual(['$a']);
    expect(next.byId.size).toBe(1);
  });

  it('keeps a failed echo visible with its reason, and confirms it later', () => {
    const echoed = addLocalEcho(EMPTY_TIMELINE, 't1', DRAFT);
    const failed = failLocalEcho(echoed, 't1', 'offline');

    expect(failed.events).toStrictEqual(['local:t1']);
    expect(failed.byId.get('local:t1')).toMatchObject({ state: 'failed', failure: 'offline' });
    expect(failLocalEcho(failed, 'nobody', 'x')).toBe(failed);
    expect(confirmLocalEcho(failed, message('$real', 't1')).events).toStrictEqual(['$real']);
  });

  it('puts a join the server ordered first above the confirmed message', () => {
    const echoed = addLocalEcho(EMPTY_TIMELINE, 'a', DRAFT);
    const next = appendSync(echoed, {
      ...NOT_LIMITED,
      events: [message('$join'), message('$a', 'a')],
    });

    expect(next.events).toStrictEqual(['$join', '$a']);
  });

  it('keeps an echo still pending below the confirmed one and later events', () => {
    const two = addLocalEcho(addLocalEcho(EMPTY_TIMELINE, 'a', DRAFT), 'b', DRAFT);
    const next = appendSync(two, { ...NOT_LIMITED, events: [message('$a', 'a'), message('$x')] });

    expect(next.events).toStrictEqual(['$a', '$x', 'local:b']);
    expect(next.byId.get('local:b')?.state).toBe('pending');
  });

  it('puts a server copy above an older echo when it is confirmed first', () => {
    const two = addLocalEcho(addLocalEcho(EMPTY_TIMELINE, 'a', DRAFT), 'b', DRAFT);
    const next = confirmLocalEcho(two, message('$b', 'b'));

    expect(next.events).toStrictEqual(['$b', 'local:a']);
  });

  it('keeps a failed echo below later synced events', () => {
    const failed = failLocalEcho(addLocalEcho(EMPTY_TIMELINE, 'a', DRAFT), 'a', 'offline');
    const next = appendSync(failed, { ...NOT_LIMITED, events: messages('$x') });

    expect(next.events).toStrictEqual(['$x', 'local:a']);
    expect(next.byId.get('local:a')?.state).toBe('failed');
  });

  it('makes a retried echo pending again where it was', () => {
    const echoed = addLocalEcho(EMPTY_TIMELINE, 't1', DRAFT);
    const failed = failLocalEcho(echoed, 't1', 'offline');
    const later = appendSync(failed, { ...NOT_LIMITED, events: messages('$b') });
    const retried = addLocalEcho(later, 't1', DRAFT);

    expect(retried.events).toStrictEqual(['$b', 'local:t1']);
    expect(retried.byId.get('local:t1')).toMatchObject({ state: 'pending', failure: null });
  });

  it('cuts the oldest synced event at the cap, never a pending echo', () => {
    const base = addLocalEcho(EMPTY_TIMELINE, 't1', DRAFT);
    const ids = Array.from({ length: MAX_TIMELINE_EVENTS }, (_, i) => `$e${String(i)}`);
    const next = appendSync(base, { ...NOT_LIMITED, events: messages(...ids) });

    expect(next.events).toHaveLength(MAX_TIMELINE_EVENTS);
    expect(next.events[0]).toBe('$e1');
    expect(next.events.at(-1)).toBe('local:t1');
    expect(next.byId.has('$e0')).toBe(false);
    expect(next.pendingByTxn.get('t1')).toBe('local:t1');
  });
});

describe('an echo whose server copy comes from /messages', () => {
  const base = appendSync(EMPTY_TIMELINE, { ...NOT_LIMITED, events: messages('$a') });
  const gapped = appendSync(base, { limited: true, prevBatch: 'p5', events: messages('$z') });
  const echoed = addLocalEcho(gapped, 't1', DRAFT);
  const synced = { ...NOT_LIMITED, events: [message('$real', 't1')] };

  it('is dropped by a gap fill, the copy taking its place in history', () => {
    const filled = fillGap(echoed, [message('$c'), message('$real', 't1')], 'p6');
    const next = appendSync(filled, synced);

    expect(filled.events).toStrictEqual(['$a', '$real', '$c', '$z']);
    expect(filled.pendingByTxn.size).toBe(0);
    expect(filled.byId.has('local:t1')).toBe(false);
    expect(next.events).toStrictEqual(filled.events);
    expect(next.byId.size).toBe(4);
  });

  it('is dropped by /sync when the gap fill brought the copy without a txn id', () => {
    const filled = fillGap(echoed, messages('$real'), 'p6');
    const next = appendSync(filled, synced);

    expect(filled.events).toStrictEqual(['$a', '$real', '$z', 'local:t1']);
    expect(next.events).toStrictEqual(['$a', '$real', '$z']);
    expect(next.pendingByTxn.size).toBe(0);
    expect(next.byId.size).toBe(3);
  });

  it('is dropped by a page of older history', () => {
    const next = prependHistory(echoed, [message('$real', 't1')], null);

    expect(next.events).toStrictEqual(['$real', '$a', '$z']);
    expect(next.pendingByTxn.size).toBe(0);
    expect(next.byId.has('local:t1')).toBe(false);
  });

  it('changes nothing when /sync repeats a held event and there is no echo', () => {
    const held = appendSync(base, { ...NOT_LIMITED, events: [message('$a', 't1')] });

    expect(held).toStrictEqual(base);
  });
});
