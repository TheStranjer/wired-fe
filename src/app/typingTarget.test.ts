/**
 * Tests for where the reader types (WFE-376): the focused room window's room
 * while the line holds a message; nothing for a blank line, a command, another
 * kind of window, or `matrixSendTyping` off.
 */
import { describe, expect, it } from 'vitest';

import { isMessageDraft, typingTarget } from './typingTarget';
import { appReducer } from '../state/reducer';
import { ACCOUNT, ROOM_ID, roomDesk } from '../test/roomWindow';

const TARGET = { accountKey: ACCOUNT.key, roomId: ROOM_ID };

describe(isMessageDraft, () => {
  it.each([
    ['plain text', 'hello', true],
    ['a literal leading slash', '//shrug', true],
    ['a command', '/join #room', false],
    ['a lone slash', '/', false],
    ['nothing', '', false],
    ['blanks', '   ', false],
  ])('reads %s', (_name, text, expected) => {
    expect(isMessageDraft(text)).toBe(expected);
  });
});

describe(typingTarget, () => {
  it('is the room of the focused room window', () => {
    expect(typingTarget(roomDesk(), 'hello')).toStrictEqual(TARGET);
  });

  it('is nothing for a command or an empty line', () => {
    expect(typingTarget(roomDesk(), '/me waves')).toBeNull();
    expect(typingTarget(roomDesk(), '')).toBeNull();
  });

  it('is nothing while another kind of window is focused', () => {
    const state = roomDesk();
    const [status] = state.windows.windows;
    const away = appReducer(state, {
      type: 'windows',
      action: { type: 'activate', id: status?.id ?? '' },
    });

    expect(typingTarget(away, 'hello')).toBeNull();
  });

  it('is nothing when matrixSendTyping is off', () => {
    const off = appReducer(roomDesk(), { type: 'settings', settings: { matrixSendTyping: false } });

    expect(typingTarget(off, 'hello')).toBeNull();
  });
});
