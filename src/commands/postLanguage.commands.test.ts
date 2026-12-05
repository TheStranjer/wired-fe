/**
 * Tests for `--lang` on the commands that post (WFE-467): `/compose`, `/reply`
 * and `/dm` over the real app reducer, an invalid code refused before anything
 * is sent.
 */
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { command as compose } from './defs/compose';
import { command as dm } from './defs/dm';
import { command as reply } from './defs/reply';
import type { CommandContext } from './types';
import { accountKey, type StoredAccount } from '../accounts/accountStore';
import { initialAppState } from '../state/appState';
import { composerFields } from '../state/composerActions';
import { type AppAction, appReducer } from '../state/reducer';
import { fakeCommandContext } from '../test/commandContext';
import { status } from '../test/fixtures';
import { server } from '../test/server';
import { type WindowRef, windowId } from '../windows/model';

const ORIGIN = 'https://wired.example';

const LAIN: StoredAccount = {
  key: accountKey(ORIGIN, '1'),
  origin: ORIGIN,
  accountId: '1',
  handle: 'lain@wired.example',
  token: 'token',
  refreshToken: null,
  expiresAt: null,
};

const HOME: WindowRef = { kind: 'home', accountKey: LAIN.key, target: null };

const COMPOSER = windowId({ kind: 'composer', accountKey: LAIN.key, target: '1' });

const REFUSED = { ok: false, message: '--lang takes a two-letter language code, or none' };

/** A session whose home window shows one Japanese post, and a context over it as it now is. */
function session(): { readonly context: () => CommandContext } {
  let state = initialAppState();
  const dispatch = (action: AppAction): void => {
    state = appReducer(state, action);
  };
  dispatch({ type: 'accounts', accounts: [LAIN], activeKey: LAIN.key });
  dispatch({ type: 'windows', action: { type: 'open', ref: HOME, title: 'home' } });
  const post = status('7', { language: 'ja' });
  dispatch({ type: 'statuses', windowId: windowId(HOME), statuses: [post], where: 'newer' });
  return {
    context: () =>
      fakeCommandContext({
        state,
        windows: state.windows,
        dispatch,
        dispatchWindows: (action) => {
          dispatch({ type: 'windows', action });
        },
      }),
  };
}

/** The `language` and `status` of every create sent. */
function serveCreate(): unknown[] {
  const sent: unknown[] = [];
  server.use(
    http.post(`${ORIGIN}/api/v1/statuses`, async ({ request }) => {
      const body = (await request.json()) as Record<string, unknown>;
      sent.push([body['status'], body['language']]);
      return HttpResponse.json(status('42'));
    }),
  );
  return sent;
}

describe('/compose --lang', () => {
  it('picks the language of the composer it opens', async () => {
    const run = session();
    await compose.run('hallo --lang de', run.context());

    expect(composerFields(run.context().state, COMPOSER)).toMatchObject({
      text: 'hallo',
      language: 'de',
    });
  });

  it('refuses an invalid code and opens nothing', async () => {
    const run = session();

    await expect(compose.run('--lang deu', run.context())).resolves.toStrictEqual(REFUSED);
    expect(run.context().state.composers.size).toBe(0);
  });
});

describe('/reply --lang', () => {
  it("answers in the post's language, or the one the flag names", async () => {
    const sent = serveCreate();
    const run = session();
    await reply.run('a0 hai', run.context());
    await reply.run('a0 --lang de hallo', run.context());
    await reply.run('a0 nothing --lang none', run.context());

    expect(sent).toStrictEqual([
      ['hai', 'ja'],
      ['hallo', 'de'],
      ['nothing', undefined],
    ]);
  });

  it('picks the language of the reply composer it opens', async () => {
    const run = session();
    await reply.run('a0 --lang de --in float', run.context());

    expect(composerFields(run.context().state, COMPOSER).language).toBe('de');
  });

  it('leaves the reply composer to the default without the flag', async () => {
    const run = session();
    await reply.run('a0', run.context());

    expect(composerFields(run.context().state, COMPOSER)).not.toHaveProperty('language');
  });

  it('refuses an invalid code and sends nothing', async () => {
    const sent = serveCreate();

    await expect(reply.run('a0 hi --lang 12', session().context())).resolves.toStrictEqual(REFUSED);
    expect(sent).toStrictEqual([]);
  });
});

describe('/dm --lang', () => {
  it('sends the language named before the handle, after it or behind the message', async () => {
    const sent = serveCreate();
    const run = session();
    await dm.run('--lang de @alice one', run.context());
    await dm.run('@alice --lang ja two', run.context());
    await dm.run('@alice three --lang ru', run.context());
    await dm.run('@alice four', run.context());

    expect(sent).toStrictEqual([
      ['@alice one', 'de'],
      ['@alice two', 'ja'],
      ['@alice three', 'ru'],
      ['@alice four', 'en'],
    ]);
  });

  it.each(['--lang x1 @alice hi', '@alice --lang x1 hi'])('refuses "%s"', async (args) => {
    await expect(dm.run(args, session().context())).resolves.toStrictEqual(REFUSED);
  });

  it.each(['@alice --lang de', '@alice --lang de --lang ja'])(
    'refuses "%s", which leaves no message beside the flag',
    async (args) => {
      await expect(dm.run(args, session().context())).resolves.toStrictEqual({
        ok: false,
        message: 'Usage: /dm @user@host message [--lang <code>]',
      });
    },
  );
});
