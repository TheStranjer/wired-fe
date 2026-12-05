/**
 * The due check of decision 5: a cached profile a day old or more is detected
 * again, so a tab left open notices a server upgrade or downgrade. When to
 * check is the caller's business; clock, cache and detection are handed in.
 */
import type { Detect, InstanceProfile } from './detect';
import { type ProfileStorage, cacheProfile, readDetectedAt } from './profileCache';

/** The age at which a detected profile is detected again, in milliseconds. */
export const REDETECT_AFTER_MS = 24 * 60 * 60 * 1000;

/** What a due check needs. */
export type RedetectDeps = {
  readonly storage: ProfileStorage;
  readonly detect: Detect;
  /** The current moment, epoch ms. */
  readonly now: () => number;
};

/**
 * Detects one origin again if it is due and answers the new profile, which is
 * cached; null when it is not due, is already being asked, or could not be
 * read, in which case what is cached stays and the origin stays due.
 */
export type Redetect = (origin: string) => Promise<InstanceProfile | null>;

/** A {@link Redetect} over {@link deps}, remembering which origins it is asking. */
export function createRedetect(deps: RedetectDeps): Redetect {
  const asking = new Set<string>();
  return async (origin) => {
    const startedAt = deps.now();
    const age = startedAt - readDetectedAt(deps.storage, origin);
    if (age < REDETECT_AFTER_MS || asking.has(origin)) {
      return null;
    }
    asking.add(origin);
    const detected = await deps.detect(origin);
    asking.delete(origin);
    if (!detected.ok) {
      return null;
    }
    cacheProfile(deps.storage, detected.value, startedAt);
    return detected.value;
  };
}
