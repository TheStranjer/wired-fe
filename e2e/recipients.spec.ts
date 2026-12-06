/**
 * The recipients of a reply (WFE-478): on a Wired that advertises explicit
 * addressing, replying to a post that names a second person shows the
 * "To: …" line; the line opens the list of recipients, unticking one and
 * sending creates the reply with `to` naming only the other; and on a Wired
 * that does not, the line says the recipients are in the text and clicking it
 * raises the error alert instead of the list.
 */

import { expect, test, type Page } from '@playwright/test';

import { alertOf, dismissAlert } from './fixtures/alert';
import { HANDLE } from './fixtures/content';
import { showWindow, signIn, watchErrors, type Instance } from './fixtures/session';
import { floatOf, pane } from './fixtures/tiling';
import { json } from './fixtures/wire';
import { routeWired } from './fixtures/wired';

/** The title of the stream feed's window: its name behind a tilde. */
const STREAM = '~stream';

/** The fixture post that names a second person. */
const POST = 'the LAN is all one network';

/** What the fixture's NodeInfo says, with explicit addressing among the features. */
const ADDRESSING_NODEINFO = {
  version: '2.1',
  software: { name: 'wired', version: '0.1.0' },
  metadata: {
    nodeName: 'The Wired',
    features: ['pleroma_api', 'quote_posting', 'editing', 'pleroma_explicit_addressing'],
  },
};

/** The fake Wired, advertising explicit addressing. */
const ADDRESSING: Instance = {
  handle: HANDLE,
  route: async (page) => {
    await routeWired(page);
    await page.route('**/nodeinfo/2.1', async (route) => {
      await json(route, ADDRESSING_NODEINFO);
    });
  },
};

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

/** Presses the reply button of the fixture post that names two people. */
async function replyToPost(page: Page): Promise<void> {
  await pane(page, STREAM)
    .locator('article')
    .filter({ hasText: POST })
    .getByRole('button', { name: /^Reply to post / })
    .click();
}

/** Opens the list from the "To:" line, unticks {@link acct} and closes it with Escape. */
async function untick(page: Page, acct: string): Promise<void> {
  const list = page.getByRole('dialog', { name: 'Reply recipients' });
  await floatOf(page, 'compose')
    .getByRole('button', { name: /^To: @alice/ })
    .click();
  await list.getByRole('checkbox', { name: acct, exact: true }).uncheck();
  await page.keyboard.press('Escape');
  await expect(list).toHaveCount(0);
}

/** Types {@link text} into the reply composer and sends it. */
async function sendReply(page: Page, text: string): Promise<void> {
  const composer = floatOf(page, 'compose');
  await composer.getByRole('textbox', { name: 'Post text' }).fill(text);
  await composer.getByRole('button', { name: 'send', exact: true }).click();
  await expect(pane(page, 'compose')).toHaveCount(0);
}

test('unticking a recipient leaves it out of `to`', async ({ page }) => {
  const errors = watchErrors(page);
  const created = watchCreates(page);
  await signIn(page, ADDRESSING);
  await showWindow(page, STREAM, 'feed');
  await replyToPost(page);
  await expect(
    floatOf(page, 'compose').getByRole('button', { name: 'To: @alice @eve' }),
  ).toBeVisible();

  await untick(page, 'eve');
  await sendReply(page, 'hello alice');

  expect(created).toHaveLength(1);
  expect(created[0]).toMatchObject({ status: 'hello alice', to: ['alice'] });
  expect(errors).toStrictEqual([]);
});

test('a server without explicit addressing refuses the list', async ({ page }) => {
  await signIn(page);
  await showWindow(page, STREAM, 'feed');
  await replyToPost(page);

  await floatOf(page, 'compose').getByRole('button', { name: 'To: (in the text)' }).click();

  await expect(alertOf(page)).toContainText(
    'This server can only address a reply through the @mentions in its text',
  );
  await dismissAlert(page);
  await expect(page.getByRole('dialog', { name: 'Reply recipients' })).toHaveCount(0);
});
