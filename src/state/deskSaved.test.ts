/**
 * The focus history is memory only: the saved desk never carries it.
 */
import { describe, expect, it } from 'vitest';

import { savedDesktops } from './deskSaved';
import { threePanes } from '../windows/desktopFixtures';
import { EMPTY_DESKTOP, withFocus } from '../windows/desktopPanes';

describe(savedDesktops, () => {
  it('is the very list when no desktop has a history', () => {
    const plain = [EMPTY_DESKTOP];

    expect(savedDesktops(plain)).toBe(plain);
  });

  it('leaves the history off every desktop', () => {
    const remembered = withFocus(threePanes(), 'p1');
    const [saved] = savedDesktops([remembered]);

    expect(remembered.focusHistory).toBeDefined();
    expect(saved).toStrictEqual({
      tree: remembered.tree,
      floats: remembered.floats,
      focusedPaneId: 'p1',
    });
  });
});
