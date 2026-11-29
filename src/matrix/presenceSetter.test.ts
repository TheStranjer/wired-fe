/**
 * Tests for the app's presence setter behind `/away` and `/back` (WFE-378):
 * the PUT goes to the account's homeserver as its Matrix user, a success holds
 * or releases the sync loop's away flag, a refusal comes back as a message and
 * changes nothing, and an account with no Matrix session says so.
 */
import { HttpResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';

import { isAway, setAway } from './outgoingPresence';
import { setMatrixPresence } from './presenceSetter';
import { recordCalls } from '../test/matrixCalls';
import { matrixSetup } from '../test/matrixSession';
import { ORIGIN, setup } from '../test/refreshHarness';

describe(setMatrixPresence, () => {
  afterEach(() => {
    setAway('https://wired.example#1', false);
  });

  it('puts unavailable with the message as the account, and holds the loop away', async () => {
    const { deps, key } = matrixSetup();
    const seen = recordCalls(ORIGIN, () => HttpResponse.json({}));

    const answer = await setMatrixPresence(deps, key, {
      presence: 'unavailable',
      statusMsg: 'at lunch',
    });

    expect(answer).toBeNull();
    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatchObject({
      method: 'PUT',
      path: '/_matrix/client/v3/presence/%40lain%3Awired.example/status',
      authorization: 'Bearer token-1',
    });
    expect(JSON.parse(seen[0]?.body ?? '')).toStrictEqual({
      presence: 'unavailable',
      status_msg: 'at lunch',
    });
    expect(isAway(key)).toBe(true);
  });

  it('puts online and lets the loop follow the page again', async () => {
    const { deps, key } = matrixSetup();
    recordCalls(ORIGIN, () => HttpResponse.json({}));
    setAway(key, true);

    const answer = await setMatrixPresence(deps, key, { presence: 'online', statusMsg: '' });

    expect(answer).toBeNull();
    expect(isAway(key)).toBe(false);
  });

  it('answers the homeserver error as a message and leaves the away flag alone', async () => {
    const { deps, key } = matrixSetup();
    recordCalls(ORIGIN, () =>
      HttpResponse.json({ errcode: 'M_FORBIDDEN', error: 'Presence is off' }, { status: 403 }),
    );

    const answer = await setMatrixPresence(deps, key, { presence: 'unavailable' });

    expect(answer).toBe('Matrix error M_FORBIDDEN: Presence is off');
    expect(isAway(key)).toBe(false);
  });

  it('says so when the account has no Matrix session', async () => {
    const { deps, key } = setup();

    const answer = await setMatrixPresence(deps, key, { presence: 'online' });

    expect(answer).toBe('This account has no Matrix session right now');
  });
});
