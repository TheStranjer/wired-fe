/**
 * Where a reply composer opens (WFE-480): a card's reply button pops it up as a
 * float with the caret in its text box; `/set replyIn split` brings back the
 * split beside the feed.
 */

import { expect, test, type Page } from '@playwright/test';

import { showWindow, signIn, submit, watchErrors } from './fixtures/session';
import { floatOf, pane } from './fixtures/tiling';

/** The title of the stream feed's window: its name behind a tilde. */
const STREAM = '~stream';

/** Presses the reply button of the first card of the stream. */
async function replyToFirstCard(page: Page): Promise<void> {
  await pane(page, STREAM)
    .getByRole('button', { name: /^Reply to post / })
    .first()
    .click();
}

test('the reply button opens the composer as a float, focused in its text', async ({ page }) => {
  const errors = watchErrors(page);
  await signIn(page);
  await showWindow(page, STREAM, 'feed');

  await replyToFirstCard(page);

  const composer = floatOf(page, 'compose');
  await expect(composer).toBeVisible();
  await expect(composer.getByRole('textbox', { name: 'Post text' })).toBeFocused();
  expect(errors).toStrictEqual([]);
});

test('/set replyIn split keeps the reply composer in a split', async ({ page }) => {
  const errors = watchErrors(page);
  await signIn(page);
  await showWindow(page, STREAM, 'feed');
  await submit(page, '/set replyIn split');

  await replyToFirstCard(page);

  await expect(pane(page, 'compose')).toBeVisible();
  await expect(floatOf(page, 'compose')).toHaveCount(0);
  expect(errors).toStrictEqual([]);
});
