/**
 * Tests for the `roomMembers` window kind (WFE-379): it registers under its
 * kind, its topic line is the window's title, and it takes no posts.
 */
import { describe, expect, it } from 'vitest';

import { windowKind } from './windowKind';
import { MEMBERS_WINDOW, membersDesk } from '../../test/roomMembersDesk';
import { roomSync } from '../../test/roomWindow';

describe('the room members window kind', () => {
  it('is the roomMembers kind and takes no posts', () => {
    expect(windowKind.kind).toBe('roomMembers');
    expect(windowKind.onPost).toBeUndefined();
  });

  it('words the topic line with the window title', () => {
    const state = membersDesk(roomSync({}));
    const win = state.windows.windows.find((candidate) => candidate.id === MEMBERS_WINDOW);

    expect(win === undefined ? null : windowKind.topic(win, state)).toBe(win?.title);
  });
});
