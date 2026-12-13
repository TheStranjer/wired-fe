/**
 * Tests for the Connected reasons of a `wired` block: every known kind parses
 * to its shape, unknown and malformed reasons are dropped, and a block without
 * a reasons array gives null.
 */
import { describe, expect, it } from 'vitest';

import { type ConnectedReason, connectedReasonsOf, reasonsPart } from './connectedReason';

/** A `wired` block holding {@link reasons}. */
function block(reasons: unknown): unknown {
  return { connected: { reasons } };
}

describe(connectedReasonsOf, () => {
  it.each<ConnectedReason>([
    { kind: 'followed' },
    { kind: 'affinity' },
    { kind: 'social_proof', count: 3 },
    { kind: 'tag', tag: 'lain' },
    { kind: 'trending', domain: null },
    { kind: 'trending', domain: 'mastodon.example' },
    { kind: 'exploration' },
    { kind: 'new_author' },
    { kind: 'similar' },
  ])('parses $kind to its shape', (reason) => {
    expect(connectedReasonsOf(block([reason]))).toStrictEqual([reason]);
  });

  it('drops unknown and malformed reasons, keeping the rest in order', () => {
    const reasons = connectedReasonsOf(
      block([
        { kind: 'similar' },
        { kind: 'from_the_future' },
        { kind: 'tag' },
        { kind: 'social_proof', count: 1.5 },
        { kind: 'trending' },
        'followed',
        null,
        { kind: 'affinity' },
      ]),
    );

    expect(reasons).toStrictEqual([{ kind: 'similar' }, { kind: 'affinity' }]);
  });

  it.each([null, 42, {}, { connected: {} }, block('x')])('gives null for the block %j', (wired) => {
    expect(connectedReasonsOf(wired)).toBeNull();
  });

  it('gives an empty list for an empty reasons array', () => {
    expect(connectedReasonsOf(block([]))).toStrictEqual([]);
  });
});

describe(reasonsPart, () => {
  it('holds the reasons when there are some', () => {
    expect(reasonsPart(block([{ kind: 'followed' }]))).toStrictEqual({
      connected_reasons: [{ kind: 'followed' }],
    });
  });

  it.each([null, block([]), block([{ kind: 'from_the_future' }])])(
    'is empty for the block %j',
    (wired) => {
      expect(reasonsPart(wired)).toStrictEqual({});
    },
  );
});
