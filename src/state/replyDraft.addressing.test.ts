/**
 * Tests for replies that list their recipients (WFE-477): where the account's
 * server has explicit addressing and `replyMentionsInBody` is off, the text has
 * no handle prefix and the respondents — the author first, then the mentions,
 * without the replier's own acct, once each whatever the case — become `to`;
 * with the setting on, or on a server without it (Mastodon, or one not
 * detected), the handles are written into the text as before. The composer's
 * fields start with every recipient addressed, and a posting-account change
 * builds them again for the new account.
 */
import { describe, expect, it } from 'vitest';

import { type AppState, initialAppState } from './appState';
import { type AppAction, appReducer } from './reducer';
import { replierFor } from './replier';
import { reboundReply } from './replyAccount';
import { replyDraft, replyFields } from './replyDraft';
import { DEFAULT_SETTINGS } from './settings';
import { capabilitiesOn } from '../capabilities/testCapabilities';
import { accountOn } from '../test/backendSessions';
import { status } from '../test/fixtures';

const WIRED = accountOn('https://wired.example', 'lain@wired.example');
/** The same handle on a Mastodon, so the replier is the same person on both. */
const MASTODON = accountOn('https://mastodon.example', 'lain@wired.example');

/** The reply of one account, which lists its recipients. */
const LISTING = { ownAcct: 'lain@wired.example', inBody: false };

/** The mention wire objects the posts mention. */
function mentionOf(acct: string): { id: string; username: string; acct: string; url: string } {
  return { id: acct, username: acct, acct, url: `https://wired.example/@${acct}` };
}

/** Nine's post, mentioning alice, lain (the replier), alice again in other case, and bob. */
const POST = status('7', {
  account: { ...status('x').account, acct: 'nine@pleroma.example' },
  mentions: [
    mentionOf('alice@wired.example'),
    mentionOf('LAIN@wired.example'),
    mentionOf('ALICE@wired.example'),
    mentionOf('bob@wired.example'),
  ],
});

/** A session signed in on both instances, wired.example detected with explicit addressing. */
function session(replyMentionsInBody = false): AppState {
  const actions: AppAction[] = [
    { type: 'accounts', accounts: [WIRED, MASTODON], activeKey: WIRED.key },
    {
      type: 'profile',
      profile: {
        origin: WIRED.origin,
        title: 'wired',
        capabilities: capabilitiesOn('wired', ['explicitAddressing']),
      },
    },
    {
      type: 'profile',
      profile: {
        origin: MASTODON.origin,
        title: 'mastodon',
        capabilities: capabilitiesOn('mastodon', ['editing']),
      },
    },
  ];
  return actions.reduce(appReducer, initialAppState({ ...DEFAULT_SETTINGS, replyMentionsInBody }));
}

describe(replyDraft, () => {
  it('lists the author first, then the mentions, without the replier, once each', () => {
    expect(replyDraft(POST, { ...LISTING, ownAcct: 'Lain@Wired.example' }, 'hello')).toMatchObject({
      text: 'hello',
      to: ['nine@pleroma.example', 'alice@wired.example', 'bob@wired.example'],
      inReplyToId: '7',
    });
  });

  it('keeps the text as typed, even one that names somebody', () => {
    const draft = replyDraft(POST, LISTING, '@alice@wired.example hi');

    expect(draft.text).toBe('@alice@wired.example hi');
    expect(draft.to).toContain('alice@wired.example');
  });

  it('has no `to` when the reply answers nobody but the replier', () => {
    const mine = status('7', { account: { ...status('x').account, acct: 'lain@wired.example' } });

    expect(replyDraft(mine, LISTING, 'note to self')).not.toHaveProperty('to');
  });
});

describe(replyFields, () => {
  const reply = { ...LISTING, accountKey: WIRED.key, defaultVisibility: 'public' as const };

  it('starts with no prefix and every recipient addressed', () => {
    const fields = replyFields(POST, reply);
    const accts = ['nine@pleroma.example', 'alice@wired.example', 'bob@wired.example'];

    expect(fields.text).toBe('');
    expect(fields.recipients).toStrictEqual({ all: accts, addressed: accts });
  });

  it('has no recipients when the handles are written into the text', () => {
    const fields = replyFields(POST, { ...reply, inBody: true });

    expect(fields.recipients).toStrictEqual({ all: [], addressed: [] });
    expect(fields.text).toBe('@nine@pleroma.example @alice@wired.example @bob@wired.example ');
  });
});

describe(replierFor, () => {
  it('lists the recipients on an explicit-addressing server with the setting off', () => {
    expect(replierFor(session(), WIRED.key)).toStrictEqual({
      ownAcct: 'lain@wired.example',
      inBody: false,
    });
  });

  it('writes the handles into the text with the setting on', () => {
    expect(replierFor(session(true), WIRED.key).inBody).toBe(true);
  });

  it('writes the handles into the text on a server without explicit addressing', () => {
    expect(replierFor(session(), MASTODON.key).inBody).toBe(true);
  });

  it('writes the handles into the text when nothing is known of the account', () => {
    expect(replierFor(initialAppState(), null)).toStrictEqual({ ownAcct: '', inBody: true });
  });
});

describe(reboundReply, () => {
  const state = session();
  const defaultVisibility = 'public' as const;

  /** The fields of a reply composer of {@link key}'s account. */
  function composing(key: string): ReturnType<typeof replyFields> {
    return replyFields(POST, { ...replierFor(state, key), accountKey: key, defaultVisibility });
  }

  it('is nothing for a composer that answers nobody', () => {
    const plain = { text: '', spoiler: '', visibility: defaultVisibility };

    expect(reboundReply(state, plain, { from: WIRED.key, to: MASTODON.key })).toBeNull();
  });

  it('moves the prefill to the text when the new account is on Mastodon', () => {
    const patch = reboundReply(state, composing(WIRED.key), { from: WIRED.key, to: MASTODON.key });

    expect(patch).toStrictEqual({
      text: '@nine@pleroma.example @alice@wired.example @bob@wired.example ',
      recipients: { all: [], addressed: [] },
    });
  });

  it('moves the prefill into the recipients when the new account is on Wired', () => {
    const patch = reboundReply(state, composing(MASTODON.key), {
      from: MASTODON.key,
      to: WIRED.key,
    });

    expect(patch?.text).toBe('');
    expect(patch?.recipients?.addressed).toStrictEqual([
      'nine@pleroma.example',
      'alice@wired.example',
      'bob@wired.example',
    ]);
  });

  it('keeps text the reader changed, and the prefill remembered with it', () => {
    const typed = { ...composing(MASTODON.key), text: 'my own words' };
    const memory = {
      opened: { text: '', spoiler: '', visibility: defaultVisibility },
      restored: null,
      touched: true,
    };
    const patch = reboundReply(state, { ...typed, memory }, { from: MASTODON.key, to: WIRED.key });

    expect(patch).not.toHaveProperty('text');
    expect(patch?.memory?.opened.text).toBe('');
    expect(patch?.memory?.opened.recipients).toStrictEqual(patch?.recipients);
  });

  it('rebuilds the prefill that the box remembers it opened with', () => {
    const memory = {
      opened: { text: 'x', spoiler: '', visibility: defaultVisibility },
      restored: null,
      touched: false,
    };
    const fields = { ...composing(WIRED.key), memory };
    const patch = reboundReply(state, fields, { from: WIRED.key, to: MASTODON.key });

    expect(patch?.memory?.opened.text).toBe(patch?.text);
  });
});
