/**
 * Tests for the Matrix member source of the handle provider (WFE-373): in a
 * room window the room's members complete as `@user:server`, each described
 * by its display name, beside the other handles; outside one they do not.
 */
import { describe, expect, it } from 'vitest';

import { handleProvider } from './completionProviders';
import { OTHER, member } from '../test/roomCommand';
import { roomDesk, roomSync } from '../test/roomWindow';
import { STATUS_WINDOW_ID } from '../windows/model';

describe('handleProvider in a Matrix room window', () => {
  const state = roomDesk(
    roomSync({
      state: [member(OTHER, 'join', 'Bob'), member('@alice:wired.example', 'ban')],
    }),
  );

  it('offers the room members by user id, sorted, narrowed to the typed prefix', () => {
    const provider = handleProvider(state);

    expect(provider.candidates('@')).toStrictEqual([
      '@alice:wired.example',
      '@bob:wired.example',
      '@lain@wired.example',
    ]);
    expect(provider.candidates('@b')).toStrictEqual([OTHER]);
  });

  it('describes a member by the display name, and one without a name by nothing', () => {
    const provider = handleProvider(state);

    expect(provider.describe?.(OTHER)).toMatchObject({ word: OTHER, description: 'Bob' });
    expect(provider.describe?.('@alice:wired.example')).toMatchObject({ description: '' });
  });

  it('offers no members while the focused window is not a room', () => {
    const elsewhere = { ...state, windows: { ...state.windows, activeId: STATUS_WINDOW_ID } };

    expect(handleProvider(elsewhere).candidates('@b')).toStrictEqual([]);
  });

  it('offers none for a room window whose room has not been synced', () => {
    expect(handleProvider(roomDesk()).candidates('@b')).toStrictEqual([]);
  });
});
