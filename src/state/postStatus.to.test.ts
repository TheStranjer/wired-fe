/**
 * Tests for the recipients of a post as it is sent (WFE-476): a draft's `to`
 * reaches the create only when the signed-in account's instance advertises
 * explicit addressing, so Mastodon (or an instance not yet detected) never
 * sees it.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { initialAppState } from './appState';
import { createPost } from './postStatus';
import { appReducer } from './reducer';
import { capabilitiesOn } from '../capabilities/testCapabilities';
import { accountOn, signedInOn } from '../test/backendSessions';
import { status } from '../test/fixtures';
import { server } from '../test/server';

const ORIGIN = 'https://wired.example';
const ACCOUNT = accountOn(ORIGIN, 'lain');

/** The body a create of `to: ['alice']` sends from an instance detected as {@link capabilities}. */
async function bodyFrom(capabilities: Parameters<typeof signedInOn>[1]): Promise<unknown> {
  let sent: unknown;
  server.use(
    http.post(`${ORIGIN}/api/v1/statuses`, async ({ request }) => {
      sent = await request.json();
      return HttpResponse.json(status('1'));
    }),
  );
  const state = signedInOn(ACCOUNT, capabilities).reduce(appReducer, initialAppState());

  await createPost({ state, dispatch: vi.fn() }, ACCOUNT.key, { text: 'hi', to: ['alice'] });

  return sent;
}

describe(createPost, () => {
  it('sends the recipients to an instance with explicit addressing', async () => {
    const body = await bodyFrom(capabilitiesOn('wired', ['explicitAddressing']));

    expect(body).toMatchObject({ status: 'hi', to: ['alice'] });
  });

  it('drops them for an instance without it, or one not detected yet', async () => {
    await expect(bodyFrom(capabilitiesOn('mastodon', ['editing']))).resolves.not.toHaveProperty(
      'to',
    );
    await expect(bodyFrom(null)).resolves.not.toHaveProperty('to');
  });
});
