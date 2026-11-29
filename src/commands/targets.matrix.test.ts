/**
 * Tests for the Matrix side of the target resolvers (WFE-385): a label of a
 * message in a room window makes the fedi resolvers refuse in one line instead
 * of saying there is no such post, and a label the window never gave still
 * reads as no post.
 */
import { describe, expect, it } from 'vitest';

import { resolveAccountTarget, resolveStatusTarget } from './targets';
import { contextFor, labelledDesk } from '../test/roomLabels';
import { textEvent } from '../test/roomWindow';

const REFUSAL = {
  ok: false,
  error: "That command doesn't work on Matrix messages like [a0]",
} as const;

describe('post targets in a Matrix room window', () => {
  it('refuses a message label as a post', () => {
    const { context } = contextFor(labelledDesk({ timeline: [textEvent('$1', 'hello')] }));

    expect(resolveStatusTarget('a0', context)).toStrictEqual(REFUSAL);
  });

  it('refuses a message label as the author of a post', async () => {
    const { context } = contextFor(labelledDesk({ timeline: [textEvent('$1', 'hello')] }));

    await expect(resolveAccountTarget('a0', context)).resolves.toStrictEqual(REFUSAL);
  });

  it('still says there is no post for a label the window never gave', () => {
    const { context } = contextFor(labelledDesk({ timeline: [textEvent('$1', 'hello')] }));

    expect(resolveStatusTarget('z9', context)).toStrictEqual({
      ok: false,
      error: 'No post z9 here',
    });
  });
});
