/**
 * A wait the sync loop can cut short: used for the backoff between failed
 * requests (WFE-362), so stopping the loop does not sit out the delay.
 */

/** Resolves after {@link ms}, or at once when {@link signal} aborts. */
export async function sleep(ms: number, signal: AbortSignal): Promise<void> {
  await new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true },
    );
  });
}
