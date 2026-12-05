/**
 * Tests for the follow request state: outcomes, the pages a requests window
 * holds, and the label and selection of a follow request line.
 */
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { EMPTY_BUFFER } from './buffer';
import { setFeedLines } from './bufferFeed';
import { selectableKeys } from './bufferSelection';
import { notificationItem } from './feedItem';
import { requestForLabel, selectedRequest } from './followRequestLines';
import { followOutcome } from './followRequests';
import { appReducer } from './reducer';
import { bufferFor } from './selectors';
import { AccountSchema } from '../api/schemas/account';
import {
  LAIN,
  NOTES_ID,
  REQUEST_KEY,
  fromBob,
  requestSession,
  wireAccount,
} from '../test/followRequests';

const BOB = v.parse(AccountSchema, wireAccount('2', 'bob'));
const EIRI = v.parse(AccountSchema, wireAccount('3', 'eiri'));

/** A page of {@link accounts} arriving in the window {@link windowId}. */
function page(windowId: string, accounts: (typeof BOB)[]) {
  return { type: 'followRequestsPage', windowId, accountKey: LAIN.key, accounts } as const;
}

const ANSWERED = {
  type: 'followRequestAnswered',
  accountKey: LAIN.key,
  accountId: '2',
  outcome: 'accepted',
} as const;

describe('follow request state', () => {
  it('records an outcome for the answering account only', () => {
    const state = requestSession(ANSWERED);

    expect(followOutcome(state, LAIN.key, '2')).toBe('accepted');
    expect(followOutcome(state, null, '2')).toBeNull();
  });

  it('appends pages, each account once', () => {
    const state = requestSession(page(NOTES_ID, [BOB]), page(NOTES_ID, [BOB, EIRI]));

    expect(bufferFor(state, NOTES_ID).accounts).toStrictEqual([BOB, EIRI]);
  });

  it('forgets the outcome of a request listed as pending again, and keeps others', () => {
    const answered = requestSession(ANSWERED);
    const other = appReducer(answered, page(NOTES_ID, [EIRI]));
    const again = appReducer(other, page(NOTES_ID, [BOB]));

    expect(other.followRequests).toBe(answered.followRequests);
    expect(followOutcome(again, LAIN.key, '2')).toBeNull();
  });

  it('ignores a page for a window that is gone', () => {
    const state = requestSession();

    expect(appReducer(state, page('nowhere', [BOB]))).toBe(state);
  });

  it('labels and selects a follow request line', () => {
    const buffer = bufferFor(requestSession(), NOTES_ID);

    expect(selectableKeys(buffer)).toContain(REQUEST_KEY);
    expect(requestForLabel(buffer, 'A1')?.key).toBe(REQUEST_KEY);
    expect(requestForLabel(buffer, 'a0')).toBeNull();
    expect(selectedRequest(buffer)).toBeNull();
    expect(selectedRequest({ ...buffer, selectedKey: REQUEST_KEY })?.key).toBe(REQUEST_KEY);
  });

  it('labels a follow request in a feed too', () => {
    const source = { accountKey: LAIN.key, source: 'notifications' } as const;
    const item = notificationItem(fromBob('n9', 'follow_request'), source);
    const buffer = setFeedLines(EMPTY_BUFFER, [item]);

    expect(requestForLabel(buffer, 'a0')?.key).toBe(`notif:${LAIN.key}:n9`);
  });
});
