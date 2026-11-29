/**
 * Tests for the typing notifier (WFE-376) with fake timers: a start, the 20
 * second throttle while typing goes on, a stop, and a move to another room.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { type TypingTarget, createTypingNotifier } from './typingNotifier';

const A: TypingTarget = { accountKey: 'k#1', roomId: '!a:x' };
const B: TypingTarget = { accountKey: 'k#1', roomId: '!b:x' };
const OTHER_ACCOUNT: TypingTarget = { accountKey: 'k#2', roomId: '!a:x' };

/** A notifier over the fake clock and the calls it makes, as `[room, typing]` pairs. */
function notifier(): {
  readonly update: (target: TypingTarget | null) => void;
  readonly sent: (readonly [string, boolean])[];
} {
  const sent: (readonly [string, boolean])[] = [];
  const made = createTypingNotifier(
    (target, typing) => sent.push([`${target.accountKey} ${target.roomId}`, typing]),
    () => Date.now(),
  );
  return { update: made.update, sent };
}

describe(createTypingNotifier, () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('sends typing true once when typing starts', () => {
    const { update, sent } = notifier();

    update(A);
    update(A);

    expect(sent).toStrictEqual([['k#1 !a:x', true]]);
  });

  it('repeats typing true at most every 20 seconds while typing goes on', () => {
    const { update, sent } = notifier();

    update(A);
    vi.advanceTimersByTime(19_999);
    update(A);
    vi.advanceTimersByTime(1);
    update(A);
    vi.advanceTimersByTime(5_000);
    update(A);

    expect(sent).toStrictEqual([
      ['k#1 !a:x', true],
      ['k#1 !a:x', true],
    ]);
  });

  it('sends typing false when the reader stops, and nothing for a stop that follows', () => {
    const { update, sent } = notifier();

    update(A);
    update(null);
    update(null);

    expect(sent).toStrictEqual([
      ['k#1 !a:x', true],
      ['k#1 !a:x', false],
    ]);
  });

  it('sends nothing for a reader who never typed', () => {
    const { update, sent } = notifier();

    update(null);

    expect(sent).toStrictEqual([]);
  });

  it('starts again right away after a stop, without waiting out the throttle', () => {
    const { update, sent } = notifier();

    update(A);
    update(null);
    update(A);

    expect(sent).toStrictEqual([
      ['k#1 !a:x', true],
      ['k#1 !a:x', false],
      ['k#1 !a:x', true],
    ]);
  });

  it('stops in the old room and starts in the new one when the room changes', () => {
    const { update, sent } = notifier();

    update(A);
    update(B);
    update(OTHER_ACCOUNT);

    expect(sent).toStrictEqual([
      ['k#1 !a:x', true],
      ['k#1 !a:x', false],
      ['k#1 !b:x', true],
      ['k#1 !b:x', false],
      ['k#2 !a:x', true],
    ]);
  });
});
