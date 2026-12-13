/**
 * Tests for replaceStatus and the Connected reasons: an update carries none, so
 * the ones a line arrived with stay.
 */
import { describe, expect, it } from 'vitest';

import { type Buffer, EMPTY_BUFFER, type LineData } from './buffer';
import { replaceStatus } from './bufferPosts';
import type { Status } from '../api/schemas/status';
import { status } from '../test/fixtures';

/** Status `a` as Wired sends it in the Connected timeline, picked for {@link kind}. */
function picked(kind: string): Status {
  return status('a', { wired: { connected: { reasons: [{ kind }] } } });
}

/** A buffer whose one line shows {@link shown}. */
function holding(shown: Status): Buffer {
  const line: LineData = { kind: 'post', key: 'post:a', status: shown, accountKey: null };
  return { ...EMPTY_BUFFER, lines: [line] };
}

/** The status of the buffer's one line. */
function shownBy(buffer: Buffer): Status | undefined {
  const [line] = buffer.lines;
  return line?.kind === 'post' ? line.status : undefined;
}

describe(replaceStatus, () => {
  it('keeps the old reasons when the new status has none', () => {
    const after = replaceStatus(holding(picked('followed')), status('a', { favourited: true }));

    expect(shownBy(after)?.favourited).toBe(true);
    expect(shownBy(after)?.connected_reasons).toStrictEqual([{ kind: 'followed' }]);
  });

  it('takes the new reasons when the new status has them', () => {
    const after = replaceStatus(holding(picked('followed')), picked('affinity'));

    expect(shownBy(after)?.connected_reasons).toStrictEqual([{ kind: 'affinity' }]);
  });

  it('leaves a status that never had reasons without the key', () => {
    const after = replaceStatus(holding(status('a')), status('a', { favourited: true }));

    expect(shownBy(after)).not.toHaveProperty('connected_reasons');
  });
});
