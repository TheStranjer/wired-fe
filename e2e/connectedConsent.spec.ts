/**
 * The Connected consent question (decision 28) by keyboard: it takes focus on
 * the preselected level once the reader is signed in, the arrow keys move
 * between the levels, and Enter on Save sends the choice, closes the box and
 * gives the keyboard back to the command line.
 */

import { expect, test } from '@playwright/test';

import { routeUnasked } from './fixtures/connectedConsent';
import { connect, watchErrors } from './fixtures/session';

test('the question takes focus, moves by arrows and saves by Enter', async ({ page }) => {
  const errors = watchErrors(page);
  const bodies = await routeUnasked(page);
  await connect(page);
  const dialog = page.getByRole('dialog', { name: 'How should Connected work for you?' });
  await expect(dialog.getByRole('radio', { name: 'Connected', exact: true })).toBeFocused();

  await page.keyboard.press('ArrowDown');
  await expect(dialog.getByRole('radio', { name: 'Connected and learning' })).toBeChecked();
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('button', { name: 'Save' })).toBeFocused();
  await page.keyboard.press('Enter');

  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('combobox', { name: 'Command line' })).toBeFocused();
  expect(bodies).toStrictEqual([{ consent: 'learning' }]);
  expect(errors).toStrictEqual([]);
});
