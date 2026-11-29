/**
 * Tests that a Matrix 401 (`M_UNKNOWN_TOKEN`, ../api/matrix) triggers the same
 * refresh and single retry as a fedi 401, while other Matrix errors pass through.
 */
import { describe, expect, it, vi } from 'vitest';

import { withFreshToken } from './refreshSession';
import type { ApiError } from '../api/errors';
import type { ApiSession } from '../api/session';
import { type Result, err, ok } from '../lib/result';
import { newPair, serveRefresh, setup } from '../test/refreshHarness';

const EXPIRED: ApiError = {
  kind: 'matrix',
  status: 401,
  error: {
    type: 'unknown-token',
    errcode: 'M_UNKNOWN_TOKEN',
    message: 'Expired',
    softLogout: true,
  },
};

const FORBIDDEN: ApiError = {
  kind: 'matrix',
  status: 403,
  error: { type: 'forbidden', errcode: 'M_FORBIDDEN', message: 'No' },
};

describe(withFreshToken, () => {
  it('refreshes after a Matrix 401 and retries with the new token', async () => {
    const { deps, key } = setup();
    const refresh = serveRefresh(newPair);
    const call = vi.fn<(session: ApiSession) => Promise<Result<string, ApiError>>>();
    call.mockResolvedValueOnce(err(EXPIRED)).mockResolvedValueOnce(ok('done'));

    const result = await withFreshToken(deps, key, call);

    expect(result).toStrictEqual(ok('done'));
    expect(call.mock.calls.map(([session]) => session.token)).toStrictEqual(['token-1', 'token-2']);
    expect(refresh.requests()).toBe(1);
  });

  it('passes a Matrix 403 through without a refresh', async () => {
    const { deps, key } = setup();
    const refresh = serveRefresh(newPair);
    const call = vi.fn<(session: ApiSession) => Promise<Result<string, ApiError>>>();
    call.mockResolvedValue(err(FORBIDDEN));

    const result = await withFreshToken(deps, key, call);

    expect(result).toStrictEqual(err(FORBIDDEN));
    expect(call).toHaveBeenCalledTimes(1);
    expect(refresh.requests()).toBe(0);
  });
});
