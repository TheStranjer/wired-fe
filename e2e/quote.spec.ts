/**
 * Quoting from a feed pane (WFE-262): in the custom `~stream` feed, a post
 * card's quote button opens a composer pane bound to the post instead of filling
 * the command line (a plain line would post as the feed's account, not quote);
 * typing and sending creates the
 * status with a `quote_id` and no error anywhere.
 */

import { expect, test, type Page } from '@playwright/test';

import { logRegion, showWindow, signIn, watchErrors } from './fixtures/session';
import { pane } from './fixtures/tiling';

/** The title of the stream feed's window: its name behind a tilde. */
const STREAM = '~stream';

/** The text typed into the quote composer. */
const COMMENT = 'quoting the wired';

/** Collects the JSON body of every status create the page sends. */
function watchCreates(page: Page): unknown[] {
  const created: unknown[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/api/v1/statuses')) {
      created.push(request.postDataJSON());
    }
  });
  return created;
}

/** The quote button of the first card of the stream that may be quoted. */
async function quoteFirstCard(page: Page): Promise<void> {
  await pane(page, STREAM)
    .getByRole('button', { name: /^Quote post / })
    .first()
    .click();
}

/** The quote composer shows the quoted post; {@link COMMENT} is typed and sent. */
async function sendQuote(page: Page): Promise<void> {
  const composer = pane(page, 'compose');
  await expect(composer.getByText(/^Quoting @/u)).toBeVisible();
  await composer.getByRole('textbox', { name: 'Post text' }).fill(COMMENT);
  await composer.getByRole('button', { name: 'send', exact: true }).click();
  await expect(pane(page, 'compose')).toHaveCount(0);
}

test('Quote from a feed card opens a composer, and sending creates the quote', async ({ page }) => {
  const errors = watchErrors(page);
  const created = watchCreates(page);
  await signIn(page);
  await showWindow(page, STREAM, 'feed');

  await quoteFirstCard(page);
  await sendQuote(page);

  await showWindow(page, 'status');
  await expect(logRegion(page, 'status')).toContainText('❝ quoted @');
  await expect(logRegion(page, 'status')).not.toContainText("can't post");
  expect(created).toHaveLength(1);
  expect(created[0]).toMatchObject({ status: COMMENT });
  expect(created[0]).toHaveProperty('quote_id');
  expect(errors).toStrictEqual([]);
});
