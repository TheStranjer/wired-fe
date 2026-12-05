/**
 * Tests for `/followers` and `/following`: the window opened for the window's
 * own account, a handle, a post label and through `/as`; the refusals; and the
 * definitions. Their hotkeys are in src/keys/keymap.follows.test.ts.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { command as postAs } from './as';
import { command as followers } from './followers';
import { command as following } from './following';
import { accountKey } from '../../accounts/accountStore';
import { fakeCommandContext } from '../../test/commandContext';
import { TEST_DATE, status } from '../../test/fixtures';
import { homeContext } from '../../test/homeWindow';
import { server } from '../../test/server';
import type { CommandContext } from '../types';

const ORIGIN = 'https://wired.example';
const LAIN_KEY = accountKey(ORIGIN, '1');
const BOB_KEY = accountKey(ORIGIN, '2');

const NINE_WIRE = {
  id: '9',
  username: 'nine',
  acct: 'nine@pleroma.example',
  display_name: 'Nine',
  created_at: TEST_DATE,
  note: '',
  url: 'https://pleroma.example/@nine',
  avatar: 'https://pleroma.example/avi.png',
  header: 'https://pleroma.example/banner.png',
  followers_count: 3,
  following_count: 4,
  statuses_count: 5,
};

const BY_NINE = status('n', { account: NINE_WIRE });

/** An account a list is about: its id and full handle. */
type Subject = readonly [id: string, handle: string];

const LAIN: Subject = ['1', 'lain@wired.example'];
const BOB: Subject = ['2', 'bob@wired.example'];
const NINE: Subject = ['9', 'nine@pleroma.example'];

/** What the window list is asked for. */
function opening(which: string, accountKeyOf: string, subject: Subject): unknown {
  const [id, handle] = subject;
  return {
    type: 'open',
    ref: { kind: 'follows', accountKey: accountKeyOf, target: id, which },
    title: `${which} · @${handle}`,
  };
}

function serveLookup(found = true): void {
  server.use(
    http.get(`${ORIGIN}/api/v1/accounts/lookup`, () => {
      return found
        ? HttpResponse.json(NINE_WIRE)
        : HttpResponse.json({ error: 'Record not found' }, { status: 500 });
    }),
  );
}

/** The home context with bob stored beside lain, for `/as`. */
function withBob(): CommandContext {
  const context = homeContext([BY_NINE]);
  context.stores.accounts.add({
    origin: ORIGIN,
    accountId: '2',
    handle: 'bob@wired.example',
    token: 'bob-token',
    refreshToken: null,
    expiresAt: null,
  });
  return context;
}

describe.each([
  { command: followers, which: 'followers' },
  { command: following, which: 'following' },
])('/$which', ({ command, which }) => {
  it('opens the window’s own account with no word', async () => {
    const context = homeContext([]);

    await expect(command.run('', context)).resolves.toStrictEqual({ ok: true });

    expect(context.dispatchWindows).toHaveBeenCalledWith(opening(which, LAIN_KEY, LAIN));
  });

  it('opens the account a handle or a post label names', async () => {
    serveLookup();
    const byHandle = homeContext([]);
    const byLabel = homeContext([BY_NINE]);

    await command.run('@nine@pleroma.example', byHandle);
    await command.run('a0', byLabel);

    const asked = opening(which, LAIN_KEY, NINE);

    expect(byHandle.dispatchWindows).toHaveBeenCalledWith(asked);
    expect(byLabel.dispatchWindows).toHaveBeenCalledWith(asked);
  });

  it('works through /as, for itself, a handle and a label', async () => {
    serveLookup();
    const context = withBob();

    await postAs.run(`bob /${which}`, context);
    await postAs.run(`bob /${which} @nine@pleroma.example`, context);
    await postAs.run(`bob /${which} a0`, context);

    const nine = opening(which, BOB_KEY, NINE);

    expect(context.dispatchWindows).toHaveBeenNthCalledWith(1, opening(which, BOB_KEY, BOB));
    expect(context.dispatchWindows).toHaveBeenNthCalledWith(2, nine);
    expect(context.dispatchWindows).toHaveBeenNthCalledWith(3, nine);
  });

  it('refuses extra words and a word that is neither handle nor label', async () => {
    const usage = { ok: false, message: `Usage: /${which} [label | @user@host]` };

    await expect(command.run('a0 more', homeContext([BY_NINE]))).resolves.toStrictEqual(usage);
    await expect(command.run('nine', homeContext([BY_NINE], 'n'))).resolves.toStrictEqual(usage);
  });

  it('refuses a handle or label that names nothing, through /as too', async () => {
    serveLookup(false);
    const context = withBob();

    const direct = await command.run('@nine@pleroma.example', context);
    const borrowed = await postAs.run(`bob /${which} @nine@pleroma.example`, context);
    const label = await postAs.run(`bob /${which} z9`, context);

    expect([direct.ok, borrowed.ok, label.ok]).toStrictEqual([false, false, false]);
    expect(context.dispatchWindows).not.toHaveBeenCalled();
  });

  it('refuses while nobody is signed in', async () => {
    await expect(command.run('', fakeCommandContext())).resolves.toStrictEqual({
      ok: false,
      message: 'Not logged in. Type /connect',
    });
  });

  it('declares its words from the catalog', () => {
    expect(command.name).toBe(which);
    expect(command.usage).toBe(`/${which} [label | @user@host]`);
    expect(command.summary).not.toBe('');
  });
});
