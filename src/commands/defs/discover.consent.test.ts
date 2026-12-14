/**
 * Tests that /discover puts the account's consent into the app state: after a
 * read and after a change, for the account it acted as, and not after a
 * failure.
 */
import { describe, expect, it } from 'vitest';

import { capabilitiesOn } from '../../capabilities/testCapabilities';
import { discoverSession, preferences, servePreferences } from '../../test/discover';

const SUPPORTED = capabilitiesOn('wired', ['connectedSettings']);

/** The consent action for the account keyed {@link handle}. */
function kept(handle: string, consent: string | null): unknown {
  const accountKey = `https://wired.example#${handle}`;
  return { type: 'connectedConsent', accountKey, consent };
}

describe('/discover and the kept consent', () => {
  it.each([
    ['', 'learning'],
    ['consent off', 'off'],
  ])('keeps the answer to %j', async (args, consent) => {
    servePreferences(preferences(consent));
    const run = discoverSession(SUPPORTED);

    await run.run(args);

    expect(run.dispatched()).toStrictEqual([kept('lain', consent)]);
  });

  it('keeps it for the account /as names', async () => {
    servePreferences(preferences(null));
    const run = discoverSession(SUPPORTED);

    await run.as('bob /discover');

    expect(run.dispatched()).toStrictEqual([kept('bob', null)]);
  });

  it('keeps nothing when the server fails', async () => {
    servePreferences({ error: 'boom' }, 500);
    const run = discoverSession(SUPPORTED);

    await run.run('consent off');

    expect(run.dispatched()).toStrictEqual([]);
  });
});
