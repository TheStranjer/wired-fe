/**
 * Tests for the lists part of the app state — what it keeps through the app's
 * reducer, how a list is found by id or title, and the windows of a list.
 */
import { describe, expect, it } from 'vitest';

import { initialAppState } from './appState';
import { findList, unquoted } from './lists';
import { listCloses, listRetitles, listWindowOpen } from './listWindow';
import { appReducer } from './reducer';
import type { List } from '../api/schemas/list';

const FRIENDS: List = { id: '7', title: 'Close Friends', replies_policy: null, exclusive: false };
const SEVEN: List = { id: '8', title: '7', replies_policy: null, exclusive: false };

describe('the lists slice', () => {
  it('keeps each account’s lists, the delete asked and the membership count', () => {
    const kept = appReducer(initialAppState(), {
      type: 'lists',
      accountKey: 'k',
      lists: [FRIENDS],
    });
    const ask = { accountKey: 'k', list: FRIENDS };
    const asked = appReducer(kept, { type: 'askListDelete', ask });
    const changed = appReducer(asked, { type: 'listMembership' });

    expect(changed.lists.get('k')).toStrictEqual([FRIENDS]);
    expect(changed.listDelete).toBe(ask);
    expect(changed.membershipRevision).toBe(1);
    expect(appReducer(asked, { type: 'askListDelete', ask })).toBe(asked);
    expect(appReducer(asked, { type: 'askListDelete', ask: null }).listDelete).toBeNull();
  });
});

describe(findList, () => {
  it('prefers an exact id, then a title in any case, quoted or not', () => {
    const lists = [SEVEN, FRIENDS];

    expect(findList(lists, '7')).toBe(FRIENDS);
    expect(findList(lists, ' close friends ')).toBe(FRIENDS);
    expect(findList(lists, '"Close Friends"')).toBe(FRIENDS);
    expect(findList(lists, 'nobody')).toBeNull();
  });

  it('takes only a pair of quotes off', () => {
    expect(['"a b"', '"', '"a', 'a"'].map(unquoted)).toStrictEqual(['a b', '"', '"a', 'a"']);
  });
});

describe('the windows of a list', () => {
  const opened = appReducer(initialAppState(), {
    type: 'windows',
    action: listWindowOpen(FRIENDS, 'k'),
  });
  const { windows } = opened.windows;
  const id = windows.at(-1)?.id;

  it('opens `list · title` on the list’s id', () => {
    expect(listWindowOpen(FRIENDS, 'k')).toStrictEqual({
      type: 'open',
      ref: { kind: 'list', accountKey: 'k', target: '7' },
      title: 'list · Close Friends',
    });
  });

  it('retitles and closes the windows of that account’s list only', () => {
    expect(listRetitles(windows, 'k', { id: '7', title: 'Kin' })).toStrictEqual([
      { type: 'retitle', id, title: 'list · Kin' },
    ]);
    expect(listCloses(windows, 'k', '7')).toStrictEqual([{ type: 'close', id }]);
    expect(listCloses(windows, 'other', '7')).toStrictEqual([]);
    expect(listCloses(windows, 'k', '8')).toStrictEqual([]);
  });
});
