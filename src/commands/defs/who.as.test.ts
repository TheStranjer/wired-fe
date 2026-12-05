/** Tests for `/as … /who`: the same instance, another one, and a post it cannot find. */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { command as postAs } from './as';
import { command as who } from './who';
import { opening } from './whoHarness';
import { accountKey } from '../../accounts/accountStore';
import { status, TEST_DATE } from '../../test/fixtures';
import { homeContext, ORIGIN } from '../../test/homeWindow';
import { server } from '../../test/server';
import { buildRegistry } from '../registry';
import type { CommandContext, Registry } from '../types';

const OTHER = 'https://other.example';
const POST = status('p');

/** A registry holding `/as` and `/who`. */
function registry(): Registry {
  const built = buildRegistry([postAs, who]);
  if (!built.ok) {
    throw new Error(built.error);
  }
  return built.value;
}

/** The home context with another account stored at {@link origin}. */
function withBob(origin: string, post = POST): CommandContext {
  const context = { ...homeContext([post]), registry: registry() };
  context.stores.accounts.add({
    origin,
    accountId: '2',
    handle: 'bob@other.example',
    token: 'bob-token',
    refreshToken: null,
    expiresAt: null,
  });
  return context;
}

describe('/as … /who', () => {
  it('reads through the other account on the same instance', async () => {
    const context = withBob(ORIGIN);

    await postAs.run('bob@other.example /who a0 boosts', context);

    expect(context.dispatchWindows).toHaveBeenCalledExactlyOnceWith(
      opening('boosts', 'p', accountKey(ORIGIN, '2')),
    );
  });

  it.each([
    ['its url', status('p', { url: 'https://wired.example/@lain/p' }), '/@lain/p'],
    ['its uri', POST, '/n/p'],
  ])('finds the post on another instance by %s', async (_what, post, path) => {
    const asked: (string | null)[] = [];
    server.use(
      http.get(`${OTHER}/api/v2/search`, ({ request }) => {
        asked.push(new URL(request.url).searchParams.get('q'));
        return HttpResponse.json({ statuses: [{ ...status('there'), created_at: TEST_DATE }] });
      }),
    );
    const context = withBob(OTHER, post);

    await postAs.run('bob@other.example /who a0', context);

    expect(asked).toStrictEqual([`${ORIGIN}${path}`]);
    expect(context.dispatchWindows).toHaveBeenCalledExactlyOnceWith(
      opening('favourites', 'there', accountKey(OTHER, '2')),
    );
  });

  it.each([
    [200, { statuses: [] }, "@bob@other.example's server can't find that post"],
    [500, { error: 'boom' }, 'boom'],
  ])('refuses when the search answers %d', async (code, body, words) => {
    server.use(http.get(`${OTHER}/api/v2/search`, () => HttpResponse.json(body, { status: code })));
    const context = withBob(OTHER);

    const outcome = await postAs.run('bob@other.example /who a0', context);

    expect(outcome).toMatchObject({ ok: false });
    expect(JSON.stringify(outcome)).toContain(words);
    expect(context.dispatchWindows).not.toHaveBeenCalled();
  });
});
