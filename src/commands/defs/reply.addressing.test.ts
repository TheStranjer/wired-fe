/**
 * Tests for `/reply a0 text` and the reply composer it opens, against a Wired
 * and a Mastodon fixture (WFE-477): on Wired, with `replyMentionsInBody` off,
 * the create carries `to` — the author, then the mentions, not the replier —
 * and the text without a prefix; with the setting on, or on Mastodon, the
 * handles are in the text and there is no `to`. The composer opens with the
 * recipients all addressed and no prefix on Wired.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { command } from './reply';
import { capabilitiesOn } from '../../capabilities/testCapabilities';
import { initialAppState } from '../../state/appState';
import { composerFields } from '../../state/composerActions';
import { type AppAction, appReducer } from '../../state/reducer';
import { DEFAULT_SETTINGS } from '../../state/settings';
import { accountOn } from '../../test/backendSessions';
import { fakeCommandContext } from '../../test/commandContext';
import { status } from '../../test/fixtures';
import { server } from '../../test/server';
import { type WindowRef, windowId } from '../../windows/model';
import type { CommandContext } from '../types';

const ORIGIN = 'https://wired.example';
const LAIN = accountOn(ORIGIN, 'lain@wired.example');
const HOME: WindowRef = { kind: 'home', accountKey: LAIN.key, target: null };

/** The composer window's id: the first draft, posting as lain's line. */
const COMPOSER_ID = windowId({ kind: 'composer', accountKey: LAIN.key, target: '1' });

/** Nine's post, mentioning alice and the replier. */
const POST = status('7', {
  account: { ...status('x').account, acct: 'nine@pleroma.example' },
  mentions: [
    { id: 'a', username: 'alice', acct: 'alice@wired.example', url: 'https://wired.example/@a' },
    { id: 'l', username: 'lain', acct: 'lain@wired.example', url: 'https://wired.example/@l' },
  ],
});

/** Lain's session on an instance detected as {@link backend}, showing {@link POST} in the home window. */
function feed(backend: 'wired' | 'mastodon', replyMentionsInBody = false): CommandContext {
  const flags = backend === 'wired' ? (['explicitAddressing'] as const) : ([] as const);
  const profile = { origin: ORIGIN, title: 'Test', capabilities: capabilitiesOn(backend, flags) };
  const actions: AppAction[] = [
    { type: 'accounts', accounts: [LAIN], activeKey: LAIN.key },
    { type: 'profile', profile },
    { type: 'windows', action: { type: 'open', ref: HOME, title: 'home' } },
    { type: 'statuses', windowId: windowId(HOME), statuses: [POST], where: 'newer' },
  ];
  const state = actions.reduce(
    appReducer,
    initialAppState({ ...DEFAULT_SETTINGS, replyMentionsInBody }),
  );
  return fakeCommandContext({ state, windows: state.windows });
}

/** The body of the one create `/reply` sends from {@link context} with {@link args}. */
async function sentBody(context: CommandContext, args: string): Promise<unknown> {
  let body: unknown;
  server.use(
    http.post(`${ORIGIN}/api/v1/statuses`, async ({ request }) => {
      body = await request.json();
      return HttpResponse.json(status('reply'));
    }),
  );
  await command.run(args, context);
  return body;
}

describe('/reply a0 text', () => {
  it('sends the recipients as `to` and no prefix on Wired with the setting off', async () => {
    const body = await sentBody(feed('wired'), 'a0 hello there');

    expect(body).toMatchObject({
      status: 'hello there',
      to: ['nine@pleroma.example', 'alice@wired.example'],
      in_reply_to_id: '7',
    });
  });

  it('writes the handles into the text on Wired with the setting on', async () => {
    const body = await sentBody(feed('wired', true), 'a0 hello there');

    expect(body).toMatchObject({
      status: '@nine@pleroma.example @alice@wired.example hello there',
    });
    expect(body).not.toHaveProperty('to');
  });

  it('writes the handles into the text on Mastodon, with no `to`', async () => {
    const body = await sentBody(feed('mastodon'), 'a0 hello there');

    expect(body).toMatchObject({
      status: '@nine@pleroma.example @alice@wired.example hello there',
    });
    expect(body).not.toHaveProperty('to');
  });
});

describe('/reply a0', () => {
  it('opens a composer with no prefix and every recipient addressed on Wired', async () => {
    const context = feed('wired');

    await command.run('a0', context);
    const actions = vi.mocked(context.dispatch).mock.calls.map(([action]) => action);
    const applied = actions.reduce(appReducer, context.state);

    expect(composerFields(applied, COMPOSER_ID)).toMatchObject({
      text: '',
      recipients: {
        all: ['nine@pleroma.example', 'alice@wired.example'],
        addressed: ['nine@pleroma.example', 'alice@wired.example'],
      },
    });
  });
});
