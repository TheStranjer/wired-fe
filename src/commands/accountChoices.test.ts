/**
 * Tests for the argument choices of `/account` (and `/acc`, `/accounts`) and
 * `/postas` (WFE-486): the subcommands, and the signed-in accounts, by number
 * and by handle, after `switch`, `logout` and `/postas`, with the active one
 * marked and the flags of `/postas` not mistaken for an account.
 */
import { describe, expect, it } from 'vitest';

import { argumentProvider } from './argumentProvider';
import type { ChoiceContext } from './choiceTypes';
import { type Provider, startCompletion } from './complete';
import { command as account } from './defs/account';
import { command as postas } from './defs/postas';
import { buildRegistry } from './registry';
import type { StoredAccount } from '../accounts/accountStore';
import { initialAppState } from '../state/appState';
import { appReducer } from '../state/reducer';
import { ACCOUNT } from '../test/completionSessions';

/** A second signed-in account, on another instance. */
const OTHER: StoredAccount = {
  ...ACCOUNT,
  key: 'https://other.example#2',
  origin: 'https://other.example',
  accountId: '2',
  handle: 'alice@other.example',
};

/** The context of a session with {@link accounts} signed in and the second of them active. */
function contextOf(accounts: readonly StoredAccount[]): ChoiceContext {
  const state = appReducer(initialAppState(), {
    type: 'accounts',
    accounts,
    activeKey: accounts[1]?.key ?? null,
  });
  return { capabilities: null, state };
}

/** The provider over the real `/account` and `/postas` for {@link context}. */
function providerOf(context: ChoiceContext): Provider {
  const built = buildRegistry([account, postas]);
  if (!built.ok) {
    throw new Error(built.error);
  }
  return argumentProvider(built.value, context);
}

/** Every candidate Tab would cycle through for {@link text}. */
function candidates(
  text: string,
  context: ChoiceContext = contextOf([ACCOUNT, OTHER]),
): readonly string[] {
  return startCompletion(text, text.length, [providerOf(context)])?.state.candidates ?? [];
}

describe('/account choices', () => {
  it('offers the subcommands first, under every name of the command', () => {
    expect(candidates('/account ')).toStrictEqual(['list', 'logout', 'next', 'switch']);
    expect(candidates('/acc s')).toStrictEqual(['switch']);
    expect(candidates('/accounts lo')).toStrictEqual(['logout']);
  });

  it('offers every account by number and by handle after switch and logout', () => {
    const expected = ['1', '2', 'alice@other.example', 'lain@wired.example'];

    expect(candidates('/account switch ')).toStrictEqual(expected);
    expect(candidates('/account logout ')).toStrictEqual(expected);
    expect(candidates('/account switch al')).toStrictEqual(['alice@other.example']);
    expect(candidates('/account logout 2')).toStrictEqual(['2']);
  });

  it('offers nothing for an account when nobody is signed in', () => {
    expect(candidates('/account switch ', contextOf([]))).toStrictEqual([]);
  });

  it('offers no account after list or next, nor after the account', () => {
    expect(candidates('/account list ')).toStrictEqual([]);
    expect(candidates('/account next ')).toStrictEqual([]);
    expect(candidates('/account switch 1 ')).toStrictEqual([]);
  });

  it('describes the subcommands', () => {
    const provider = providerOf(contextOf([ACCOUNT]));

    for (const word of ['list', 'switch', 'next', 'logout']) {
      expect(provider.describe?.(word, '/account ')?.description).toMatch(/\S/u);
    }

    expect(provider.describe?.('logout', '/account ')?.detail).toContain('/account logout');
    expect(provider.describe?.('switch', '/account ')?.detail).toContain('/account switch');
  });

  it('describes an account by its handle under its number, and the other way round', () => {
    const provider = providerOf(contextOf([ACCOUNT, OTHER]));
    const before = '/account switch ';

    expect(provider.describe?.('1', before)?.description).toBe('@lain@wired.example');
    expect(provider.describe?.('lain@wired.example', before)?.description).toBe('Account 1');
  });

  it('marks the active account', () => {
    const provider = providerOf(contextOf([ACCOUNT, OTHER]));
    const before = '/account logout ';

    expect(provider.describe?.('2', before)?.description).toBe('@alice@other.example (active)');
    expect(provider.describe?.('alice@other.example', before)?.description).toBe(
      'Account 2 (active)',
    );
  });
});

describe('/postas choices', () => {
  it('offers every account by number and by handle', () => {
    expect(candidates('/postas ')).toStrictEqual([
      '1',
      '2',
      'alice@other.example',
      'lain@wired.example',
    ]);
    expect(candidates('/postas la')).toStrictEqual(['lain@wired.example']);
  });

  it('offers no account after one', () => {
    expect(candidates('/postas 1 ')).toStrictEqual([]);
  });

  it('offers the accounts after a flag that takes no value', () => {
    expect(candidates('/postas --global ')).toStrictEqual([
      '1',
      '2',
      'alice@other.example',
      'lain@wired.example',
    ]);
  });

  it('describes the accounts and marks the active one', () => {
    const provider = providerOf(contextOf([ACCOUNT, OTHER]));

    expect(provider.describe?.('1', '/postas ')?.description).toBe('@lain@wired.example');
    expect(provider.describe?.('2', '/postas ')?.description).toBe('@alice@other.example (active)');
  });
});
