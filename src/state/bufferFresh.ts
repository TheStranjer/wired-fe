/**
 * The new lines of one buffer as pure transitions (decision 21): the divider
 * over what arrived unattended, the count of what arrived below a reader who
 * scrolled up, and the jump to it. Lines are remembered by key, so an edit
 * counts nothing and a deleted line stops counting. Each transition hands back
 * the very same buffer when there is nothing to change.
 */

import type { Buffer } from './buffer';
import type { Fresh } from './freshData';

/** A buffer nothing new has reached. */
const NOTHING_FRESH: Fresh = { divided: [], away: false, below: [], jump: null };

/** The first of a set of new lines still on the buffer, and how many are. */
export type Mark = {
  readonly key: string;
  readonly count: number;
};

/** The buffer's new lines, none when it never had any. */
function freshOf(buffer: Buffer): Fresh {
  return buffer.fresh ?? NOTHING_FRESH;
}

/** The lines of {@link buffer} among {@link keys}, as keys, top to bottom. */
function onBuffer(buffer: Buffer, keys: readonly string[]): readonly string[] {
  if (keys.length === 0) {
    return keys;
  }
  const wanted = new Set(keys);
  return buffer.lines.filter((line) => wanted.has(line.key)).map((line) => line.key);
}

/** Where {@link keys} start on the buffer and how many are there; null for none. */
function markOf(buffer: Buffer, keys: readonly string[]): Mark | null {
  const held = onBuffer(buffer, keys);
  const [key] = held;
  return key === undefined ? null : { key, count: held.length };
}

/** Where the "N new" divider goes; null when there is none. */
export function dividerMark(buffer: Buffer): Mark | null {
  return markOf(buffer, freshOf(buffer).divided);
}

/** What arrived below the reader; null when nothing did. */
export function belowMark(buffer: Buffer): Mark | null {
  return markOf(buffer, freshOf(buffer).below);
}

/**
 * The buffer with {@link keys} just arrived: under the divider unless the
 * window is {@link attended}, and counted below a reader who scrolled up.
 */
export function withArrivals(buffer: Buffer, keys: readonly string[], attended: boolean): Buffer {
  const fresh = freshOf(buffer);
  if (keys.length === 0 || (attended && !fresh.away)) {
    return buffer;
  }
  const grown = (held: readonly string[]): readonly string[] =>
    onBuffer(buffer, [...held, ...keys]);
  return {
    ...buffer,
    fresh: {
      ...fresh,
      divided: attended ? fresh.divided : grown(fresh.divided),
      below: fresh.away ? grown(fresh.below) : fresh.below,
    },
  };
}

/** The reader scrolled up ({@link away}) or reached the bottom, which clears the count. */
export function withAway(buffer: Buffer, away: boolean): Buffer {
  const fresh = freshOf(buffer);
  if (fresh.away === away) {
    return buffer;
  }
  return { ...buffer, fresh: { ...fresh, away, below: away ? fresh.below : [] } };
}

/** Ask for a scroll to the first line below the reader, and stop counting. */
export function withJump(buffer: Buffer): Buffer {
  const mark = belowMark(buffer);
  if (mark === null) {
    return buffer;
  }
  const fresh = freshOf(buffer);
  const jump = { key: mark.key, seq: (fresh.jump?.seq ?? 0) + 1 };
  return { ...buffer, fresh: { ...fresh, below: [], jump } };
}

/** The divider taken away: the window is being attended to. */
export function withDividerRead(buffer: Buffer): Buffer {
  const fresh = freshOf(buffer);
  return fresh.divided.length === 0 ? buffer : { ...buffer, fresh: { ...fresh, divided: [] } };
}
