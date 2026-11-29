/**
 * Tests for the gap of a room's timeline (WFE-370): where a limited `/sync`
 * records it, and how a page of `/messages` fills it.
 */
import { describe, expect, it } from 'vitest';

import { appendSync, fillGap } from './matrixTimeline';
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

  it('has no anchor when the limited batch brought nothing new, and keeps the gap through a plain sync', () => {
    const bare = appendSync(base, { limited: true, prevBatch: 'p5', events: messages('$b') });
    const later = appendSync(gapped, { ...NOT_LIMITED, events: messages('$g') });

    expect(bare.gapBefore).toBe('p5');
    expect(bare.gapAnchor).toBeNull();
    expect(later.gapBefore).toBe('p5');
    expect(later.gapAnchor).toBe('$e');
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

  it('adds at the end when the gap has no anchor', () => {
    const bare = appendSync(base, { limited: true, prevBatch: 'p5', events: messages('$b') });

    expect(fillGap(bare, messages('$c'), 'p6').events).toStrictEqual(['$a', '$b', '$c']);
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
