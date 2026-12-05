/**
 * The OAuth login routes (decision 8) every fake instance answers the same
 * way; ./instance registers them beside its session routes.
 */

import type { Page } from '@playwright/test';

import { ORIGIN, json } from './wire';

/** The login routes (decision 8): authorize answers the 302 back with the code. */
export function routeLogin(page: Page): readonly Promise<unknown>[] {
  return [
    page.route('**/oauth/authorize*', async (route) => {
      const state = new URL(route.request().url()).searchParams.get('state') ?? '';
      const target = new URL(`${ORIGIN}/`);
      target.searchParams.set('code', 'test-code');
      target.searchParams.set('state', state);
      await route.fulfill({ status: 302, body: '', headers: { location: target.toString() } });
    }),
    page.route('**/api/v1/apps', async (route) => {
      await json(route, {
        name: 'WIRED',
        redirect_uri: 'urn:ietf:wg:oauth:2.0:oob',
        client_id: 'wiredfe-test-client-id',
        client_secret: 'wiredfe-test-client-secret',
      });
    }),
    page.route('**/oauth/token', async (route) => {
      await json(route, {
        access_token: 'wiredfe-test-token',
        token_type: 'Bearer',
        scope: 'read write follow push',
      });
    }),
  ];
}
