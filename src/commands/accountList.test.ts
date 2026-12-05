/** Tests for the account list's unread counts (decision 22). */
import { describe, expect, it } from 'vitest';

import { command } from './defs/account';
import { type UnreadCount, serverCounted } from '../state/unreadCounts';
import { BOB, keyOf, LAIN, signedIn } from '../test/accountWindows';

const CAPPED: UnreadCount = { source: 'page', count: 40, capped: true, ids: [] };

describe('/account unread counts', () => {
  it.each([
    [serverCounted('server', 3), '> 1: @lain@wired.example (3)'],
    [CAPPED, '> 1: @lain@wired.example (40+)'],
    [serverCounted('server', 0), '> 1: @lain@wired.example'],
  ])('prints each account with its count', async (unread, line) => {
    const base = signedIn([LAIN, BOB]);
    const state = { ...base.state, unread: new Map([[keyOf(1), unread]]) };

    await command.run('', { ...base, state });

    expect(base.print).toHaveBeenCalledWith(line);
    expect(base.print).toHaveBeenCalledWith('  2: @bob@wired.example');
  });
});
