/**
 * Tests for the Matrix side of signing out (WFE-394): the risk of losing
 * encrypted history by secret storage and key backup, the server logout (its
 * failure ignored) before the crypto store goes, and an expiry that forces the
 * account out leaving the store alone. The machine owner is a fake and the
 * homeserver is served by MSW.
 */
import { HttpResponse, http } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { forgetCryptoStore, machineFor } from './crypto/machineOwner';
import { matrixSessionFor } from './session';
import { matrixSignOutCalls } from './signOut';
import { WHOAMI, matrixSetup, serveWhoami } from '../test/matrixSession';
import { ORIGIN, serveRefresh } from '../test/refreshHarness';
import { server } from '../test/server';

vi.mock(import('./crypto/machineOwner'), () => ({
  forgetCryptoStore: vi.fn(),
  machineFor: vi.fn(),
}));

const DEFAULT_KEY = `${ORIGIN}/_matrix/client/v3/user/:userId/account_data/m.secret_storage.default_key`;
const LOGOUT = `${ORIGIN}/_matrix/client/v3/logout`;

/** The machine owner's promise of a machine whose backup is {@link enabled}. */
async function machineWithBackup(
  enabled: boolean,
): Promise<Awaited<NonNullable<ReturnType<typeof machineFor>>>> {
  return await Promise.resolve({
    isBackupEnabled: async () => await Promise.resolve(enabled),
  } as never);
}

/** Serve the default-key account data as {@link content}, or as never set. */
function serveDefaultKey(content: Record<string, unknown> | null): void {
  server.use(
    http.get(DEFAULT_KEY, () =>
      content === null
        ? HttpResponse.json({ errcode: 'M_NOT_FOUND', error: 'Not found' }, { status: 404 })
        : HttpResponse.json(content),
    ),
  );
}

/** Serve the logout, answering {@link status}, and record how often it was called. */
function serveLogout(status: number): { readonly calls: () => number } {
  let calls = 0;
  server.use(
    http.post(LOGOUT, () => {
      calls += 1;
      return status === 200
        ? HttpResponse.json({})
        : HttpResponse.json({ errcode: 'M_UNKNOWN', error: 'boom' }, { status });
    }),
  );
  return { calls: () => calls };
}

describe('the sign-out risk', () => {
  beforeEach(() => {
    vi.mocked(machineFor).mockReset();
  });

  it('is none for both secret storage and an active backup', async () => {
    const { deps, key } = matrixSetup();
    serveDefaultKey({ key: 'abc' });
    vi.mocked(machineFor).mockReturnValue(machineWithBackup(true));

    await expect(matrixSignOutCalls(deps).risk(key)).resolves.toBe(false);
  });

  it('is there without secret storage', async () => {
    const { deps, key } = matrixSetup();
    serveDefaultKey(null);
    vi.mocked(machineFor).mockReturnValue(machineWithBackup(true));

    await expect(matrixSignOutCalls(deps).risk(key)).resolves.toBe(true);
  });

  it('is there when the default key was removed', async () => {
    const { deps, key } = matrixSetup();
    serveDefaultKey({});
    vi.mocked(machineFor).mockReturnValue(machineWithBackup(true));

    await expect(matrixSignOutCalls(deps).risk(key)).resolves.toBe(true);
  });

  it('is there without an active backup', async () => {
    const { deps, key } = matrixSetup();
    serveDefaultKey({ key: 'abc' });
    vi.mocked(machineFor).mockReturnValue(machineWithBackup(false));

    await expect(matrixSignOutCalls(deps).risk(key)).resolves.toBe(true);
  });

  it('is there when the backup is unknown because no machine is open', async () => {
    const { deps, key } = matrixSetup();
    serveDefaultKey({ key: 'abc' });
    vi.mocked(machineFor).mockReturnValue(null);

    await expect(matrixSignOutCalls(deps).risk(key)).resolves.toBe(true);
  });

  it('is there when the machine cannot say', async () => {
    const { deps, key } = matrixSetup();
    serveDefaultKey({ key: 'abc' });
    vi.mocked(machineFor).mockRejectedValue(new Error('never opened'));

    await expect(matrixSignOutCalls(deps).risk(key)).resolves.toBe(true);
  });

  it('is none for an account without Matrix', async () => {
    const { deps, key } = matrixSetup(false);

    await expect(matrixSignOutCalls(deps).risk(key)).resolves.toBe(false);
    expect(machineFor).not.toHaveBeenCalled();
  });
});

describe('leaving Matrix', () => {
  beforeEach(() => {
    vi.mocked(forgetCryptoStore).mockReset();
    vi.mocked(forgetCryptoStore).mockResolvedValue(true);
  });

  it('logs the device out on the server, then deletes the crypto store', async () => {
    const { deps, key } = matrixSetup();
    const logout = serveLogout(200);

    await expect(matrixSignOutCalls(deps).leave(key)).resolves.toBe(true);

    expect(logout.calls()).toBe(1);
    expect(forgetCryptoStore).toHaveBeenCalledWith(key);
  });

  it('deletes the store although the server logout failed', async () => {
    const { deps, key } = matrixSetup();
    const logout = serveLogout(500);

    await expect(matrixSignOutCalls(deps).leave(key)).resolves.toBe(true);

    expect(logout.calls()).toBe(1);
    expect(forgetCryptoStore).toHaveBeenCalledWith(key);
  });

  it('says so when another tab holds the store', async () => {
    const { deps, key } = matrixSetup();
    serveLogout(200);
    vi.mocked(forgetCryptoStore).mockResolvedValue(false);

    await expect(matrixSignOutCalls(deps).leave(key)).resolves.toBe(false);
  });

  it('only deletes the store when the instance has lost Matrix', async () => {
    const { deps, key } = matrixSetup(false);
    const logout = serveLogout(200);

    await matrixSignOutCalls(deps).leave(key);

    expect(logout.calls()).toBe(0);
    expect(forgetCryptoStore).toHaveBeenCalledWith(key);
  });
});

describe('an account that expires', () => {
  it('keeps its crypto store', async () => {
    const { deps, key, actions } = matrixSetup();
    vi.mocked(forgetCryptoStore).mockReset();
    serveWhoami();
    serveRefresh(() => HttpResponse.json({ error: 'invalid_grant' }, { status: 400 }));

    await matrixSessionFor(deps, key)?.request(WHOAMI);

    expect(actions).toContainEqual({ type: 'accountExpired', accountKey: key });
    expect(forgetCryptoStore).not.toHaveBeenCalled();
  });
});
