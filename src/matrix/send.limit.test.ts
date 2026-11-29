/**
 * Tests for the rate limit of a send (WFE-371): `M_LIMIT_EXCEEDED` waits what
 * the server asks (a second when it does not say, half a minute at most) and
 * sends again once under the same transaction id. The wait runs on fake timers.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

import { sendText } from './send';
import { TARGET, answerSends, limited, sendDesk, sent } from '../test/matrixSend';
import { roomSync } from '../test/roomWindow';

/** Starts a send on fake timers into a desk whose homeserver answers {@link answers}. */
function startSend(...answers: readonly Response[]): {
  readonly sending: Promise<string | null>;
  readonly seen: ReturnType<typeof answerSends>;
} {
  vi.useFakeTimers({ toFake: ['setTimeout'] });
  const desk = sendDesk(roomSync({}));
  const seen = answerSends(...answers);
  const sending = sendText(desk.context(), { ...TARGET, text: 'hello', msgtype: 'm.text' });
  return { sending, seen };
}

describe('a rate limit', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('waits what the server asks, then sends again under the same transaction id', async () => {
    const { sending, seen } = startSend(limited(2000), sent());

    await vi.advanceTimersByTimeAsync(1999);

    expect(seen).toHaveLength(1);

    await vi.advanceTimersByTimeAsync(1);

    await expect(sending).resolves.toBeNull();
    expect(seen).toHaveLength(2);
    expect(seen[1]).toStrictEqual(seen[0]);
  });

  it('waits a second when the server does not say how long', async () => {
    const { sending, seen } = startSend(limited(), sent());

    await vi.advanceTimersByTimeAsync(999);

    expect(seen).toHaveLength(1);

    await vi.advanceTimersByTimeAsync(1);

    await expect(sending).resolves.toBeNull();
    expect(seen).toHaveLength(2);
  });

  it('never waits longer than half a minute', async () => {
    const { sending, seen } = startSend(limited(600_000), sent());

    await vi.advanceTimersByTimeAsync(29_999);

    expect(seen).toHaveLength(1);

    await vi.advanceTimersByTimeAsync(1);

    await expect(sending).resolves.toBeNull();
    expect(seen).toHaveLength(2);
  });

  it('retries only once: a second limit fails the send', async () => {
    const { sending, seen } = startSend(limited(10), limited(10));

    await vi.advanceTimersByTimeAsync(10);

    await expect(sending).resolves.toContain('Too many requests');
    expect(seen).toHaveLength(2);
  });
});
