/** Tests that catching up looks past a pinned footer for the newest post. */
import { describe, expect, it } from 'vitest';

import { newestId } from './catchUpPages';
import { EMPTY_BUFFER } from '../state/buffer';
import { addStatuses } from '../state/bufferPosts';
import { status } from '../test/fixtures';

const FOOTER = addStatuses(EMPTY_BUFFER, [status('9')], 'pinned');

describe(newestId, () => {
  it('names no post of the pinned footer', () => {
    expect(newestId(FOOTER.lines)).toBeNull();
    expect(newestId(addStatuses(FOOTER, [status('3')], 'newer').lines)).toBe('3');
  });
});
