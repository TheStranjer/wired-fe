/**
 * What a reader (or a signal) asks of a window's loader, kept on its buffer as
 * counters the loader hook reacts to: older history, and catching up with what
 * is newer than the window shows (decision 21). Pure; each hands back the very
 * same buffer when there is nothing to ask.
 */

import type { Buffer } from './buffer';
import type { FeedSourceRef } from './feeds';

/** The counters of what was asked, part of every {@link Buffer}. */
export type BufferAsks = {
  /** Bumped to ask the window to load older items; kept until handled. */
  readonly olderRequests: number;
  /** Bumped to ask the window to fetch what is newer than it shows (decision 21). */
  readonly catchUps: number;
  /** A feed window's asks of single sources, by {@link sourceKey}; absent until one is made. */
  readonly sourceCatchUps?: ReadonlyMap<string, number>;
};

/** Ask a window to catch up; a feed may be asked for some of its sources only. */
export type CatchUpAction = {
  readonly type: 'catchUp';
  readonly windowId: string;
  /** The feed sources to catch up; absent asks for the whole window. */
  readonly sources?: readonly FeedSourceRef[];
};

/** One more ask for older history, unless the end is reached. */
export function askForOlder(buffer: Buffer): Buffer {
  return buffer.exhausted ? buffer : { ...buffer, olderRequests: buffer.olderRequests + 1 };
}

/** What names one feed source among a buffer's asks. */
export function sourceKey(ref: FeedSourceRef): string {
  return `${ref.accountKey} ${ref.source}`;
}

/** How often the feed source {@link ref} was asked to catch up, whole-window asks included. */
export function catchUpsOf(buffer: Buffer, ref: FeedSourceRef): number {
  return buffer.catchUps + (buffer.sourceCatchUps?.get(sourceKey(ref)) ?? 0);
}

/** {@link buffer} with one more ask counted for each of {@link sources}. */
function askSources(buffer: Buffer, sources: readonly FeedSourceRef[]): Buffer {
  const asked = new Map(buffer.sourceCatchUps);
  for (const key of sources.map(sourceKey)) {
    asked.set(key, (asked.get(key) ?? 0) + 1);
  }
  return { ...buffer, sourceCatchUps: asked };
}

/**
 * One more ask to catch up, of the whole window or of {@link sources}. A
 * buffer with no post or notification, or whose first page is still to come,
 * is left alone: the normal first load covers it.
 */
export function askToCatchUp(buffer: Buffer, sources?: readonly FeedSourceRef[]): Buffer {
  const waiting = buffer.load === 'idle' || buffer.load === 'loading';
  const empty = buffer.lines.every((line) => line.kind === 'system');
  if (waiting || empty || sources?.length === 0) {
    return buffer;
  }
  return sources === undefined
    ? { ...buffer, catchUps: buffer.catchUps + 1 }
    : askSources(buffer, sources);
}
