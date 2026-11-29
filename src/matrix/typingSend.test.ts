/**
 * Tests for sending one typing notification (WFE-376): the PUT goes to the
 * account's homeserver as its Matrix user; an account without a Matrix session
 * sends nothing.
 */
import { HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { sendTyping } from './typingSend';
import { recordCalls } from '../test/matrixCalls';
import { matrixSetup } from '../test/matrixSession';
import { ORIGIN, setup } from '../test/refreshHarness';

describe(sendTyping, () => {
  it('puts typing true as the account to the room', async () => {
    const { deps, key } = matrixSetup();
    const seen = recordCalls(ORIGIN, () => HttpResponse.json({}));

    sendTyping(deps, { accountKey: key, roomId: '!room:wired.example' }, true);

    await vi.waitFor(() => {
      expect(seen).toHaveLength(1);
    });

    expect(seen[0]).toMatchObject({
      method: 'PUT',
      path: '/_matrix/client/v3/rooms/!room%3Awired.example/typing/%40lain%3Awired.example',
      authorization: 'Bearer token-1',
    });
    expect(JSON.parse(seen[0]?.body ?? '')).toStrictEqual({ typing: true, timeout: 30_000 });
  });

  it('sends nothing for an account with no Matrix session', () => {
    const { deps, key } = setup();
    const seen = recordCalls(ORIGIN, () => HttpResponse.json({}));

    sendTyping(deps, { accountKey: key, roomId: '!room:wired.example' }, true);

    expect(seen).toStrictEqual([]);
  });
});
