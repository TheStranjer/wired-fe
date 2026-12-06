/**
 * Clicking a post author's avatar opens their profile (WFE-481) in the
 * placement `/set openIn.profile` chose, like the nick does.
 */

import { expect, test, type Page } from '@playwright/test';

import { logRegion, signIn, submit } from './fixtures/session';
import { floatOf } from './fixtures/tiling';
import { accountJson, json } from './fixtures/wire';

const ALICE = { id: 'AhZalic3Acc00000000000001', name: 'alice', display: 'Alice' };
const POSTED = 'She is here.';

/** Alice's account, her posts and her relationship to the session, so her profile window can load. */
async function routeAlice(page: Page): Promise<void> {
  await page.route(/\/api\/v1\/accounts\/relationships/u, async (route) => {
    await json(route, []);
  });
  await page.route(/\/api\/v1\/accounts\/AhZalic3Acc00000000000001\/statuses/u, async (route) => {
    await json(route, []);
  });
  await page.route(/\/api\/v1\/accounts\/AhZalic3Acc00000000000001(?:\?|$)/u, async (route) => {
    await json(route, accountJson(ALICE));
  });
}

test('clicking a post’s avatar opens the author’s profile where openIn.profile says', async ({
  page,
}) => {
  await routeAlice(page);
  await signIn(page);
  await submit(page, '/set openIn.profile float');

  const card = logRegion(page, 'home').getByRole('article').filter({ hasText: POSTED });
  await card
    .getByRole('button', { name: /^Open profile of @alice/u })
    .first()
    .click();

  await expect(floatOf(page, '@alice')).toBeVisible();
});
