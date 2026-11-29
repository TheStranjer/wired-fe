/**
 * Tests for where a room members window opens (WFE-379): beside the room
 * with no settings, the reader's `openIn.roomMembers` over that, and `--in`
 * over both; and that the kind can be placed at all.
 */
import { describe, expect, it } from 'vitest';

import { isPlaceableKind, resolvePlacement, type PlacementSettings } from './placement';

/** The settings that decide placement, with {@link openIn} as default. */
function settings(
  openIn: PlacementSettings['openIn'],
  by: PlacementSettings['openInByKind'],
): PlacementSettings {
  return { openIn, openInByKind: by };
}

describe('placing a room members window', () => {
  it('splits beside the room with no settings, whatever openIn says', () => {
    expect(resolvePlacement(settings('here', {}), 'roomMembers', null)).toBe('vsplit');
    expect(resolvePlacement(settings('float', {}), 'roomMembers', null)).toBe('vsplit');
  });

  it('follows the reader’s openIn.roomMembers over the default, and --in over both', () => {
    expect(resolvePlacement(settings('here', { roomMembers: 'float' }), 'roomMembers', null)).toBe(
      'float',
    );
    expect(
      resolvePlacement(settings('here', { roomMembers: 'float' }), 'roomMembers', 'here'),
    ).toBe('here');
  });

  it('is a kind the reader can place', () => {
    expect(isPlaceableKind('roomMembers')).toBe(true);
  });
});
