/**
 * New posts below a reader who scrolled up (decision 21): a streamed post
 * brings the jump button, and pressing it scrolls to the post and takes the
 * button away.
 */

import { expect, test, type Locator, type Page, type WebSocketRoute } from '@playwright/test';

import { logRegion, signIn, WIRED } from './fixtures/session';
import { statusJson } from './fixtures/wire';

/** Enough streamed posts that the scrollback has somewhere to scroll. */
const BACKLOG = 20;

/** The `update` frame carrying a post of somebody else's, saying {@link text}. */
function update(nth: number, text: string): string {
  const post = statusJson({
    id: `AhZstream${String(nth).padStart(16, '0')}`,
    who: { id: 'AhZalic3Acc00000000000001', name: 'alice', display: 'Alice' },
    html: `<p>${text}</p>`,
    at: new Date().toISOString(),
  });
  return JSON.stringify({ stream: ['user'], event: 'update', payload: JSON.stringify(post) });
}

/** Signs in with a streaming socket the spec holds; returns how to send a frame on it. */
async function signInStreaming(page: Page): Promise<(frame: string) => void> {
  const sockets: WebSocketRoute[] = [];
  await signIn(page, {
    ...WIRED,
    route: async (target) => {
      await WIRED.route(target);
      await target.routeWebSocket(/\/api\/v1\/streaming/, (socket) => {
        sockets.push(socket);
      });
    },
  });
  await expect.poll(() => sockets.length).toBeGreaterThan(0);
  return (frame) => {
    sockets.at(-1)?.send(frame);
  };
}

/** Scrolls {@link log} to its top and waits for the app to have heard the scroll. */
async function scrollToTop(log: Locator): Promise<void> {
  await log.evaluate(async (element) => {
    const heard = new Promise((resolve) => {
      element.addEventListener('scroll', resolve, { once: true });
    });
    element.scrollTo(0, 0);
    await heard;
  });
}

test('a post streamed in while scrolled up brings a jump button', async ({ page }) => {
  const send = await signInStreaming(page);
  const log = logRegion(page, 'home');
  for (let nth = 1; nth <= BACKLOG; nth += 1) {
    send(update(nth, `backlog ${String(nth)}`));
  }
  await expect(log.getByText(`backlog ${String(BACKLOG)}`, { exact: true })).toBeInViewport();
  await scrollToTop(log);

  send(update(BACKLOG + 1, 'late news'));
  const button = page.getByRole('button', { name: 'Jump to 1 new post' });
  await button.click();

  await expect(button).toHaveCount(0);
  await expect(log.getByText('late news', { exact: true })).toBeInViewport();
});
