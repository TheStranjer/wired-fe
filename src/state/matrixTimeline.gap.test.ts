/**
 * Tests for the gap of a room's timeline (WFE-370): where a limited `/sync`
 * records it, and how a page of `/messages` fills it.
 */
import { describe, expect, it } from 'vitest';

import { appendSync, fillGap } from './matrixTimeline';
import { addLocalEcho } from './matrixTimelineEcho';
import { message, messages } from './matrixTimelineFixtures';
import { EMPTY_TIMELINE, MAX_TIMELINE_EVENTS } from './matrixTimelineTypes';

const NOT_LIMITED = { limited: false, prevBatch: undefined } as const;
const FULL_IDS = Array.from({ length: MAX_TIMELINE_EVENTS }, (_, i) => `$e${String(i)}`);

describe('the gap of a limited sync', () => {
  const base = appendSync(EMPTY_TIMELINE, {
    ...NOT_LIMITED,
    events: messages('$a', '$b'),
  });
  const gapped = appendSync(base, {
    limited: true,
    prevBatch: 'p5',
    events: messages('$e', '$f'),
  });

  it('records the token and the first new event as where the gap is', () => {
    expect(gapped.events).toStrictEqual(['$a', '$b', '$e', '$f']);
    expect(gapped.gapBefore).toBe('p5');
    expect(gapped.gapAnchor).toBe('$e');
  });

  it('anchors at the first event of the batch even when it is already held', () => {
    const held = appendSync(base, { limited: true, prevBatch: 'p5', events: messages('$b') });

    expect(held.gapBefore).toBe('p5');
    expect(held.gapAnchor).toBe('$b');
  });

  it('has no anchor when the limited batch has no events', () => {
    const bare = appendSync(base, { limited: true, prevBatch: 'p5', events: [] });

    expect(bare.gapBefore).toBe('p5');
    expect(bare.gapAnchor).toBeNull();
  });

  it('keeps the gap through a plain sync', () => {
    const later = appendSync(gapped, { ...NOT_LIMITED, events: messages('$g') });

    expect(later.gapBefore).toBe('p5');
    expect(later.gapAnchor).toBe('$e');
  });
});

describe('filling a gap anchored at an event already held', () => {
  const base = appendSync(EMPTY_TIMELINE, { ...NOT_LIMITED, events: messages('$a', '$j') });
  const rejoined = appendSync(base, { limited: true, prevBatch: 'p5', events: messages('$j') });

  it('puts the page before that event, not after it', () => {
    const next = fillGap(rejoined, messages('$y', '$x'), 'p6');

    expect(next.events).toStrictEqual(['$a', '$x', '$y', '$j']);
    expect(next.gapAnchor).toBe('$x');
  });

  it('stops at an event held before the gap', () => {
    const next = fillGap(rejoined, messages('$y', '$x', '$a', '$w'), 'p6');

    expect(next.events).toStrictEqual(['$a', '$x', '$y', '$j']);
    expect(next.gapBefore).toBeNull();
  });

  it('goes before a held event that new ones follow', () => {
    const next = appendSync(base, { limited: true, prevBatch: 'p5', events: messages('$j', '$k') });

    expect(next.gapAnchor).toBe('$j');
    expect(fillGap(next, messages('$x'), 'p6').events).toStrictEqual(['$a', '$x', '$j', '$k']);
  });
});

describe(fillGap, () => {
  const base = appendSync(EMPTY_TIMELINE, { ...NOT_LIMITED, events: messages('$a', '$b') });
  const gapped = appendSync(base, { limited: true, prevBatch: 'p5', events: messages('$e', '$f') });

  it('puts a page between the old run and the new one, oldest first, and moves the gap', () => {
    const next = fillGap(gapped, messages('$d', '$c'), 'p6');

    expect(next.events).toStrictEqual(['$a', '$b', '$c', '$d', '$e', '$f']);
    expect(next.byId.get('$c')?.state).toBe('sent');
    expect(next.gapBefore).toBe('p6');
    expect(next.gapAnchor).toBe('$c');
  });

  it('closes the gap at the first event it already holds', () => {
    const chunk = [message('$d'), message('$c'), message('$b'), message('$z')];
    const next = fillGap(gapped, chunk, 'p6');

    expect(next.events).toStrictEqual(['$a', '$b', '$c', '$d', '$e', '$f']);
    expect(next.byId.has('$z')).toBe(false);
    expect(next.gapBefore).toBeNull();
    expect(next.gapAnchor).toBeNull();
  });

  it('closes the gap when the page has no end', () => {
    const next = fillGap(gapped, messages('$c'), null);

    expect(next.events).toStrictEqual(['$a', '$b', '$c', '$e', '$f']);
    expect(next.gapBefore).toBeNull();
  });

  it('closes the gap on an empty page instead of asking again', () => {
    const next = fillGap(gapped, [], 'p6');

    expect(next.events).toStrictEqual(['$a', '$b', '$e', '$f']);
    expect(next.gapBefore).toBeNull();
  });

  it('adds after the last synced event, above a pending echo, when the gap has no anchor', () => {
    const bare = appendSync(base, { limited: true, prevBatch: 'p5', events: [] });
    const echoed = addLocalEcho(bare, 't1', message('$draft'));

    expect(fillGap(echoed, messages('$c'), 'p6').events).toStrictEqual([
      '$a',
      '$b',
      '$c',
      'local:t1',
    ]);
  });

  it('fits a page into the cap, keeping the events nearest the new run, and closes the gap', () => {
    const nearly = appendSync(EMPTY_TIMELINE, {
      ...NOT_LIMITED,
      events: messages(...FULL_IDS.slice(2)),
    });
    const full = appendSync(nearly, { limited: true, prevBatch: 'p5', events: messages('$n') });
    const next = fillGap(full, messages('$y', '$x', '$w'), 'p6');

    expect(next.events).toHaveLength(MAX_TIMELINE_EVENTS);
    expect(next.events.at(-2)).toBe('$y');
    expect(next.byId.has('$x')).toBe(false);
    expect(next.gapBefore).toBeNull();
  });
});
