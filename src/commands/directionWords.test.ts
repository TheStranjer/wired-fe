/**
 * Tests for the direction words of `/focus` and `/swap` (decision 12): which
 * words name a direction and which a step.
 */
import { describe, expect, it } from 'vitest';

import { directionOf, focusStepOf } from './directionWords';

describe(directionOf, () => {
  it('reads names and vim letters, and nothing else', () => {
    expect(directionOf('j')).toBe('down');
    expect(directionOf('right')).toBe('right');
    expect(directionOf('next')).toBeNull();
  });
});

describe(focusStepOf, () => {
  it('reads directions and the cycling words, and nothing else', () => {
    expect(focusStepOf('k')).toBe('up');
    expect(focusStepOf('prev')).toBe('prev');
    expect(focusStepOf('previous')).toBeNull();
  });
});
