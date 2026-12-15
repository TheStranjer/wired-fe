/**
 * The fake Wired instance of ./wired with the Connected timeline on and a
 * reader who never chose how far to opt in (decision 28): the NodeInfo and v1
 * documents advertise `wired:connected_timeline`, the preferences `GET`
 * answers `consent: null`, and a `PUT` answers the level it was sent.
 */

import type { Page } from '@playwright/test';

import { json } from './wire';
import { routeWired } from './wired';

/** The features that turn the Connected timeline on for the Pleroma dialect. */
const FEATURES = ['pleroma_api', 'wired:connected_settings', 'wired:connected_timeline'];

/**
 * Registers the Wired routes and, over them, the Connected ones; answers with
 * the bodies of the preference `PUT`s as they arrive.
 */
export async function routeUnasked(page: Page): Promise<unknown[]> {
  const bodies: unknown[] = [];
  await routeWired(page);
  await page.route('**/nodeinfo/2.1', async (route) => {
    await json(route, {
      version: '2.1',
      software: { name: 'wired', version: '0.1.0' },
      metadata: { nodeName: 'The Wired', features: FEATURES },
    });
  });
  await page.route('**/api/v1/wired/timelines/connected/preferences', async (route) => {
    const request = route.request();
    if (request.method() !== 'PUT') {
      await json(route, { consent: null });
      return;
    }
    const sent: unknown = request.postDataJSON();
    bodies.push(sent);
    await json(route, sent);
  });
  return bodies;
}
