/**
 * Tests for where a Matrix account window opens (WFE-356): a float with no
 * settings, the reader's `openIn.matrixAccount` over that, and that the kind
 * can be placed at all.
 */
import { describe, expect, it } from 'vitest';

import { type PlacementSettings, isPlaceableKind, resolvePlacement } from './placement';

/** The settings that decide placement, with {@link openIn} as default. */
function settings(
  openIn: PlacementSettings['openIn'],
  by: PlacementSettings['openInByKind'],
): PlacementSettings {
  return { openIn, openInByKind: by };
}

describe('placing a Matrix account window', () => {
  it('floats with no settings, whatever openIn says', () => {
    expect(resolvePlacement(settings('here', {}), 'matrixAccount', null)).toBe('float');
  });

  it('follows the reader’s openIn.matrixAccount over the default', () => {
    expect(
      resolvePlacement(settings('here', { matrixAccount: 'vsplit' }), 'matrixAccount', null),
    ).toBe('vsplit');
  });

  it('is a kind the reader can place', () => {
    expect(isPlaceableKind('matrixAccount')).toBe(true);
  });
});
