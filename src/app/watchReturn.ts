/**
 * The reader coming back to the tab (decision 22): the window gaining focus and
 * the page becoming visible are one event, acted on at most once per 30 s.
 */

/** The least time between two returns acted on. */
const RETURN_LIMIT_MS = 30_000;

/** What is listened to; the page's own unless a test says otherwise. */
type Page = {
  readonly window: Pick<Window, 'addEventListener' | 'removeEventListener'>;
  readonly document: Pick<Document, 'addEventListener' | 'removeEventListener' | 'visibilityState'>;
};

/** Call `back` each time the reader returns; answers how to stop. */
export function watchReturn(back: () => void, page: Page = { window, document }): () => void {
  let last: number | null = null;
  const returned = (): void => {
    const now = Date.now();
    const soon = last !== null && now - last < RETURN_LIMIT_MS;
    if (soon || page.document.visibilityState === 'hidden') {
      return;
    }
    last = now;
    back();
  };
  page.window.addEventListener('focus', returned);
  page.document.addEventListener('visibilitychange', returned);
  return () => {
    page.window.removeEventListener('focus', returned);
    page.document.removeEventListener('visibilitychange', returned);
  };
}
