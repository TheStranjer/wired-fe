/**
 * Tests for the focused-room registry (WFE-381): a room counts as focused only
 * for the account and room a window reported, and only while scrolled to the
 * bottom.
 */
import { afterEach, describe, expect, it } from 'vitest';

import { isRoomFocused, setRoomFocus } from './roomFocus';

const ACCOUNT = 'https://wired.example#1';
const ROOM = '!room:wired.example';

describe(isRoomFocused, () => {
  afterEach(() => {
    setRoomFocus(null);
  });

  it('is false until a window reports focus', () => {
    expect(isRoomFocused(ACCOUNT, ROOM)).toBe(false);
  });

  it('is true for the reported room at the bottom', () => {
    setRoomFocus({ accountKey: ACCOUNT, roomId: ROOM, atBottom: true });

    expect(isRoomFocused(ACCOUNT, ROOM)).toBe(true);
  });

  it('is false once the window clears its focus', () => {
    setRoomFocus({ accountKey: ACCOUNT, roomId: ROOM, atBottom: true });
    setRoomFocus(null);

    expect(isRoomFocused(ACCOUNT, ROOM)).toBe(false);
  });

  it('is false when scrolled up', () => {
    setRoomFocus({ accountKey: ACCOUNT, roomId: ROOM, atBottom: false });

    expect(isRoomFocused(ACCOUNT, ROOM)).toBe(false);
  });

  it('is false for another room or another account', () => {
    setRoomFocus({ accountKey: ACCOUNT, roomId: ROOM, atBottom: true });

    expect(isRoomFocused(ACCOUNT, '!other:wired.example')).toBe(false);
    expect(isRoomFocused('https://other.example#2', ROOM)).toBe(false);
  });
});
