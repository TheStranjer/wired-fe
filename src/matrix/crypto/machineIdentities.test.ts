/** Tests for which accounts get a machine: a Matrix identity and a homeserver that still serves Matrix. */
import { describe, expect, it } from 'vitest';

import { machineIdentities } from './machineIdentities';
import { IDENTITY, matrixSetup } from '../../test/matrixSession';

describe(machineIdentities, () => {
  it('names an account with a Matrix identity on an instance that serves Matrix', () => {
    const { deps, key } = matrixSetup();

    expect(machineIdentities(deps.getState())).toStrictEqual([
      { accountKey: key, handle: 'lain@wired.example', ...IDENTITY },
    ]);
  });

  it('skips an account whose instance has no Matrix capability', () => {
    const { deps } = matrixSetup(false);

    expect(machineIdentities(deps.getState())).toStrictEqual([]);
  });

  it('skips an account without a Matrix identity', () => {
    const { deps, accounts } = matrixSetup();
    const plain = accounts.add({
      origin: 'https://wired.example',
      accountId: '2',
      handle: 'alice@wired.example',
      token: 'token-3',
      refreshToken: null,
      expiresAt: null,
      matrix: null,
    });
    deps.dispatch({ type: 'accounts', accounts: accounts.list(), activeKey: plain.key });

    expect(machineIdentities(deps.getState()).map((identity) => identity.handle)).toStrictEqual([
      'lain@wired.example',
    ]);
  });

  it('skips an account record written without the field', () => {
    const { deps, accounts } = matrixSetup();
    const old = accounts.add({
      origin: 'https://wired.example',
      accountId: '3',
      handle: 'bob@wired.example',
      token: 'token-4',
      refreshToken: null,
      expiresAt: null,
    });
    deps.dispatch({ type: 'accounts', accounts: accounts.list(), activeKey: old.key });

    expect(machineIdentities(deps.getState())).toHaveLength(1);
  });
});
