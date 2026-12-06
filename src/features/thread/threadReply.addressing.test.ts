/**
 * Tests for the thread window's inline reply against a Wired and a Mastodon
 * fixture (WFE-477): on Wired, with `replyMentionsInBody` off, the box starts
 * with every respondent addressed and the create carries `to` with no handle
 * prefix; with the setting on, or on Mastodon, the handles are written into
 * the text and no `to` goes out.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { postReply, replyDefaults } from './threadReply';
import { capabilitiesOn } from '../../capabilities/testCapabilities';
import type { AppState } from '../../state/appState';
import { appReducer } from '../../state/reducer';
import type { PostContext } from '../../state/windowKind';
import { TEST_DATE, status } from '../../test/fixtures';
import { server } from '../../test/server';
import { ORIGIN, THREAD_WINDOW, threadState } from '../../test/threadWindow';
import { activeWindow } from '../../windows/model';

/** Nine's post, naming alice and the replier lain. */
const TARGET = status('5', {
  account: { ...status('x').account, acct: 'nine@pleroma.example' },
  mentions: [
    { id: 'a', username: 'alice', acct: 'alice@wired.example', url: 'https://x/a' },
    { id: 'l', username: 'lain', acct: 'Lain@wired.example', url: 'https://x/l' },
  ],
});

/** The thread window showing {@link TARGET}, its instance detected as {@link backend}. */
function showing(backend: 'wired' | 'mastodon', replyMentionsInBody = false): AppState {
  const flags = backend === 'wired' ? (['explicitAddressing'] as const) : ([] as const);
  const profile = { origin: ORIGIN, title: 'Test', capabilities: capabilitiesOn(backend, flags) };
  const detected = appReducer(threadState(), { type: 'profile', profile });
  const shown = appReducer(detected, {
    type: 'statuses',
    windowId: THREAD_WINDOW,
    statuses: [TARGET],
    where: 'newer',
  });
  return { ...shown, settings: { ...shown.settings, replyMentionsInBody } };
}

/** The body of the create that replying `hello` in the thread window of {@link state} sends. */
async function sentBody(state: AppState): Promise<unknown> {
  let body: unknown;
  server.use(
    http.post(`${ORIGIN}/api/v1/statuses`, async ({ request }) => {
      body = await request.json();
      return HttpResponse.json(status('42'));
    }),
  );
  const context: PostContext = { state, dispatch: vi.fn(), now: () => new Date(TEST_DATE) };

  await postReply({ text: 'hello' }, activeWindow(state.windows), context);

  return body;
}

describe('the thread reply on Wired with the setting off', () => {
  it('starts the box with every respondent addressed and no prefix', () => {
    const state = showing('wired');

    expect(replyDefaults(state, activeWindow(state.windows))?.recipients).toStrictEqual({
      all: ['nine@pleroma.example', 'alice@wired.example'],
      addressed: ['nine@pleroma.example', 'alice@wired.example'],
    });
  });

  it('sends `to` and the text as typed', async () => {
    const body = await sentBody(showing('wired'));

    expect(body).toMatchObject({
      status: 'hello',
      to: ['nine@pleroma.example', 'alice@wired.example'],
    });
  });
});

describe('the thread reply with the handles in the text', () => {
  it.each([
    ['on Wired with the setting on', showing('wired', true)],
    ['on Mastodon', showing('mastodon')],
  ])('writes them in and sends no `to` %s', async (_name, state) => {
    const body = await sentBody(state);

    expect(body).toMatchObject({ status: '@nine@pleroma.example @alice@wired.example hello' });
    expect(body).not.toHaveProperty('to');
  });
});
