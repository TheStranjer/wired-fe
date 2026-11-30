/**
 * Runs tasks one after another per key (WFE-391): a task started while another
 * of the same key is still running waits for it, whatever way it ends. Tasks
 * of different keys do not wait for each other.
 */

/** The end of the last task started under each key; a key with nothing waiting has no entry. */
const TAILS = new Map<string, Promise<void>>();

/**
 * Runs {@link task} once every task started before it under {@link key} is
 * over, and resolves to what it resolves to (or rejects as it does).
 */
export async function runExclusive<T>(key: string, task: () => Promise<T>): Promise<T> {
  const before = TAILS.get(key) ?? Promise.resolve();
  const run = (async (): Promise<T> => {
    await before;
    return await task();
  })();
  const tail = run.then(
    () => undefined,
    () => undefined,
  );
  TAILS.set(key, tail);
  try {
    return await run;
  } finally {
    if (TAILS.get(key) === tail) {
      TAILS.delete(key);
    }
  }
}
