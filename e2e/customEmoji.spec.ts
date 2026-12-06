/**
 * Custom emoji in a post card's header (WFE-479): each one sits in a 1.2em
 * square slot with no border, outline, box-shadow or background of its own.
 * The display name carries two `:shortcode:` emoji served over https from a
 * stubbed origin, so the page builds real `<img class="emoji">` elements.
 */

import { expect, test } from '@playwright/test';

import { HANDLE } from './fixtures/content';
import { logRegion, signIn, type Instance } from './fixtures/session';
import { ORIGIN, accountJson, json, type Json } from './fixtures/wire';
import { routeWired } from './fixtures/wired';

/** A transparent 1x1 PNG: the picture every stubbed emoji URL answers with. */
const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

/** The two custom emoji of the author's display name. */
const SHORTCODES = ['pine', 'marten'] as const;

/** The author of the one post this spec serves: a display name with two emoji. */
function author(): Json {
  const base = accountJson({ id: 'AhZemoji0000000000000001', name: 'pinemarten', display: '' });
  return {
    ...base,
    display_name: SHORTCODES.map((code) => `:${code}:`).join(' '),
    emojis: SHORTCODES.map((code) => ({
      shortcode: code,
      url: `https://emoji.test/${code}.png`,
      static_url: `https://emoji.test/${code}.png`,
      visible_in_picker: true,
    })),
  };
}

/** The fake Wired instance, but with a home timeline of one emoji-named author. */
const WITH_EMOJI: Instance = {
  handle: HANDLE,
  route: async (page) => {
    await routeWired(page);
    await page.route('https://emoji.test/**', async (route) => {
      await route.fulfill({ status: 200, contentType: 'image/png', body: PIXEL });
    });
    await page.route('**/api/v1/timelines/home*', async (route) => {
      await json(route, [
        {
          id: 'AhZst4tus00000000000000099',
          uri: `${ORIGIN}/posts/emoji`,
          created_at: '2026-11-15T09:50:00.000Z',
          account: author(),
          content: '<p>pinecones</p>',
          visibility: 'public',
          mentions: [],
          media_attachments: [],
          emojis: [],
          replies_count: 0,
          reblogs_count: 0,
          favourites_count: 0,
        },
      ]);
    });
  },
};

test('a display-name emoji is a 1.2em square with no border, outline, shadow or background', async ({
  page,
}) => {
  await signIn(page, WITH_EMOJI);
  const emoji = logRegion(page, 'home').getByRole('img', { name: ':pine:' });
  await expect(emoji).toBeVisible();

  const box = await emoji.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      border: style.borderTopWidth,
      outline: style.outlineStyle,
      shadow: style.boxShadow,
      background: style.backgroundImage,
      fit: style.objectFit,
      width: element.getBoundingClientRect().width,
      height: element.getBoundingClientRect().height,
      em: parseFloat(style.fontSize),
    };
  });
  expect(box.border).toBe('0px');
  expect(box.outline).toBe('none');
  expect(box.shadow).toBe('none');
  expect(box.background).toBe('none');
  expect(box.fit).toBe('contain');
  expect(box.width).toBeCloseTo(box.em * 1.2, 1);
  expect(box.height).toBeCloseTo(box.em * 1.2, 1);
});
