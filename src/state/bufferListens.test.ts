/**
 * Tests for the listen lines (decision 23): pages joining oldest first at
 * either end without repeats, no label or selection for them, and gap lines
 * laid among them.
 */
import { describe, expect, it } from 'vitest';

import { EMPTY_BUFFER, type SystemLineData } from './buffer';
import { askToCatchUp } from './bufferAsks';
import { addListens } from './bufferListens';
import { selectableKeys } from './bufferSelection';
import { withSystemLines } from './feedGaps';
import { TEST_DATE } from '../test/fixtures';
import { listen } from '../test/listens';

/** The keys of a buffer's lines, top to bottom. */
function keys(lines: readonly { readonly key: string }[]): readonly string[] {
  return lines.map((line) => line.key);
}

describe(addListens, () => {
  it('turns a page around and puts older pages above', () => {
    const first = addListens(EMPTY_BUFFER, [listen('4'), listen('3')], 'newer');
    const older = addListens(first, [listen('3'), listen('2'), listen('2'), listen('1')], 'older');
    const newer = addListens(older, [listen('5')], 'newer');

    expect(keys(newer.lines)).toStrictEqual([
      'listen:1',
      'listen:2',
      'listen:3',
      'listen:4',
      'listen:5',
    ]);
  });

  it('keeps the very buffer when nothing new arrived', () => {
    const first = addListens(EMPTY_BUFFER, [listen('1')], 'newer');

    expect(addListens(first, [listen('1')], 'newer')).toBe(first);
  });

  it('lets navigation select none, and lets a loaded list catch up', () => {
    const loaded = {
      ...addListens(EMPTY_BUFFER, [listen('1')], 'newer'),
      load: 'loaded' as const,
    };

    expect(selectableKeys(loaded)).toStrictEqual([]);
    expect(askToCatchUp(loaded).catchUps).toBe(1);
  });

  it('has no moment a gap line is laid before', () => {
    const date = new Date(TEST_DATE);
    const gap: SystemLineData = {
      kind: 'system',
      key: 'sys:1',
      date,
      level: 'warn',
      text: 'gap',
      gapAt: 0,
    };
    const { lines } = addListens(EMPTY_BUFFER, [listen('1')], 'newer');

    expect(keys(withSystemLines(lines, [gap]))).toStrictEqual(['listen:1', 'sys:1']);
  });
});
