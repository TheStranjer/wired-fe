/**
 * The dwell tracker of the Connected timeline (decision 28): turns samples of
 * what is on screen, and what the reader opened, into impressions to report.
 * It is pure: it has no timers and reads no clock, so every time is an
 * argument.
 */
import type { Impression } from '../api/endpoints/connectedImpressions';

/** The dwell from which a post that was not opened is reported. */
const MIN_DWELL_MS = 500;

/** The most one step between two samples counts, so a frozen tab adds little. */
const MAX_STEP_MS = 2000;

/** The most dwell one entry holds; the server takes no more. */
const MAX_DWELL_MS = 3_600_000;

/** The most impressions one report takes. */
const MAX_BATCH = 200;

/** What a reader can open from a post. */
export type OpenKind = 'thread' | 'media' | 'profile' | 'link';

/** Collects impressions until they are drained. */
export type ImpressionTracker = {
  /** The posts at least half on screen at {@link now}, and whether the page is visible and focused. */
  readonly sample: (visibleIds: readonly string[], isAttending: boolean, now: number) => void;
  /** The reader opened {@link kind} from post {@link statusId}. */
  readonly opened: (statusId: string, kind: OpenKind) => void;
  /** Up to 200 items whose dwell reached 500 ms, removed from the tracker; the rest keep accumulating. */
  readonly drain: () => readonly Impression[];
};

/** What one call of `sample` saw. */
type Sample = {
  readonly ids: ReadonlySet<string>;
  readonly isAttending: boolean;
  readonly now: number;
};

/** The entries not yet drained, by post, in the order they were first seen. */
type Entries = Map<string, Impression>;

/** The flag each kind of open sets. */
const OPEN_FLAGS: Readonly<Record<OpenKind, Partial<Impression>>> = {
  thread: { openedThread: true },
  media: { openedMedia: true },
  profile: { openedProfile: true },
  link: { openedLink: true },
};

/** The entry of {@link statusId}, or an empty one. */
function entryOf(entries: Entries, statusId: string): Impression {
  return (
    entries.get(statusId) ?? {
      statusId,
      dwellMs: 0,
      openedThread: false,
      openedMedia: false,
      openedProfile: false,
      openedLink: false,
    }
  );
}

/** The time between two samples that counts: none unless the reader attended to both. */
function stepBetween(previous: Sample, next: Sample): number {
  if (!previous.isAttending || !next.isAttending) {
    return 0;
  }
  return Math.min(Math.max(next.now - previous.now, 0), MAX_STEP_MS);
}

/** Adds the step between two samples to every post visible in both. */
function addDwell(entries: Entries, previous: Sample, next: Sample): void {
  const step = stepBetween(previous, next);
  if (step === 0) {
    return;
  }
  for (const id of next.ids) {
    if (previous.ids.has(id)) {
      const entry = entryOf(entries, id);
      entries.set(id, { ...entry, dwellMs: Math.min(entry.dwellMs + step, MAX_DWELL_MS) });
    }
  }
}

/** Whether {@link entry} is worth reporting: read long enough, or opened. */
function isReportable(entry: Impression): boolean {
  return (
    entry.dwellMs >= MIN_DWELL_MS ||
    entry.openedThread ||
    entry.openedMedia ||
    entry.openedProfile ||
    entry.openedLink
  );
}

/** Takes the oldest reportable entries, at most one report's worth, out of {@link entries}. */
function drainBatch(entries: Entries): readonly Impression[] {
  const batch = [...entries.values()].filter(isReportable).slice(0, MAX_BATCH);
  for (const { statusId } of batch) {
    entries.delete(statusId);
  }
  return batch;
}

/** A tracker that has seen nothing yet. */
export function createImpressionTracker(): ImpressionTracker {
  const entries: Entries = new Map();
  let previous: Sample | undefined;
  return {
    sample: (visibleIds, isAttending, now) => {
      const next = { ids: new Set(visibleIds), isAttending, now };
      if (previous !== undefined) {
        addDwell(entries, previous, next);
      }
      previous = next;
    },
    opened: (statusId, kind) => {
      entries.set(statusId, { ...entryOf(entries, statusId), ...OPEN_FLAGS[kind] });
    },
    drain: () => drainBatch(entries),
  };
}
