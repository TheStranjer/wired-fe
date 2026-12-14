/**
 * Tests for the card lines of a window (decision 28): only a `connected` window
 * keeps the `less` line.
 */
import { describe, expect, it } from 'vitest';

import { actionLinesFor } from './reasonLineFor';
import { connectedDesk, HOME_ID, LAIN_CONNECTED_ID } from '../test/connectedDesk';
import type { PostActionLines } from '../ui/postActionTypes';

const LINES: PostActionLines = {
  copy: { line: '/copy a0', prefill: false },
  less: { line: '/less a0', prefill: false },
};

describe(actionLinesFor, () => {
  it('keeps less in a connected window', () => {
    expect(actionLinesFor(connectedDesk([]), LAIN_CONNECTED_ID, LINES)).toStrictEqual(LINES);
  });

  it('drops less in a home window', () => {
    expect(actionLinesFor(connectedDesk([]), HOME_ID, LINES)).toStrictEqual({
      copy: { line: '/copy a0', prefill: false },
    });
  });
});
