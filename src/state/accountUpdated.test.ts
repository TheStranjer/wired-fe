/**
 * A saved profile reaches every showing of that account: posts, boosts, quotes,
 * notifications and feed items, matched by profile url; others stay as they are.
 */
import { describe, expect, it } from 'vitest';

import { initialAppState } from './appState';
import { EMPTY_BUFFER } from './buffer';
import { bufferWithProfile, withProfile } from './bufferAccount';
import { notificationItem, postItem } from './feedItem';
import { appReducer } from './reducer';
import type { Account } from '../api/schemas/account';
import { notification, status } from '../test/fixtures';

const BEFORE = status('1').account;
const SAVED: Account = { ...BEFORE, display_name: 'Lain Iwakura', avatar: 'https://w/new.png' };
const OTHER: Account = { ...BEFORE, url: 'https://other.example/@eiri', display_name: 'Eiri' };

describe(withProfile, () => {
  it('takes the new name and picture but keeps the view’s own id and handle', () => {
    const remote = { ...BEFORE, id: '99', acct: 'lain@elsewhere' };

    expect(withProfile(remote, SAVED)).toStrictEqual({
      ...SAVED,
      id: '99',
      acct: 'lain@elsewhere',
    });
  });

  it('leaves another account alone', () => {
    expect(withProfile(OTHER, SAVED)).toBe(OTHER);
  });
});

describe('accountUpdated', () => {
  it('remembers the profile and updates the lines of every buffer', () => {
    const boost = { ...status('2'), account: OTHER, reblog: status('3'), quote: status('4') };
    const filled = appReducer(initialAppState(), {
      type: 'statuses',
      windowId: 'status',
      statuses: [boost],
      where: 'newer',
    });
    const printed = appReducer(filled, {
      type: 'print',
      windowId: 'status',
      level: 'info',
      date: new Date(0),
      text: 'hello',
    });

    const next = appReducer(printed, { type: 'accountUpdated', account: SAVED });
    const [post, line] = next.buffers.get('status')?.lines ?? [];

    expect(next.savedProfiles.get(SAVED.url)).toBe(SAVED);
    expect(post).toMatchObject({
      status: {
        account: { display_name: 'Eiri' },
        reblog: { account: { display_name: 'Lain Iwakura' } },
        quote: { account: { display_name: 'Lain Iwakura' } },
      },
    });
    expect(line).toMatchObject({ kind: 'system', text: 'hello' });
  });

  it('updates notification lines and feed items', () => {
    const source = { accountKey: 'k', source: 'home' } as const;
    const items = [
      postItem(status('1'), source),
      notificationItem(notification('n1', status('5')), source),
      notificationItem(notification('n2', null), source),
    ];

    const next = bufferWithProfile({ ...EMPTY_BUFFER, feed: { items, cursors: {} } }, SAVED);

    expect(next.feed?.items).toMatchObject([
      { status: { account: { avatar: 'https://w/new.png' } } },
      {
        notification: {
          account: { display_name: 'Lain Iwakura' },
          status: { account: { display_name: 'Lain Iwakura' } },
        },
      },
      { notification: { account: { display_name: 'Lain Iwakura' }, status: null } },
    ]);
  });
});
