/**
 * Tests for the mounted windows and their jumps (decision 22).
 */
import { describe, expect, it, vi } from 'vitest';

import { createPlaceScreens } from './placeScreens';

const JUMP = { accountKey: 'a', place: '1', catchUp: false };

describe(createPlaceScreens, () => {
  it('answers the bottom entries of the mounted views of a window', () => {
    const screens = createPlaceScreens();
    const unmount = screens.mount('w', { current: { bottomEntry: () => '7' } });
    screens.mount('w', { current: { bottomEntry: () => null } });
    screens.mount('w', { current: null });
    screens.mount('other', { current: { bottomEntry: () => '9' } });

    expect(screens.bottomEntries('w')).toStrictEqual(['7']);

    unmount();

    expect(screens.bottomEntries('w')).toStrictEqual([]);
  });

  it('holds a jump until it is made, telling who listens', () => {
    const screens = createPlaceScreens();
    const heard = vi.fn<() => void>();
    const stop = screens.subscribe(heard);

    screens.jump('w', JUMP);

    expect(screens.jumpOf('w')).toBe(JUMP);

    screens.landed('w', { ...JUMP });

    expect(screens.jumpOf('w')).toBe(JUMP);

    screens.landed('w', JUMP);

    expect(screens.jumpOf('w')).toBeNull();
    expect(heard).toHaveBeenCalledTimes(2);

    stop();
    screens.jump('w', JUMP);

    expect(heard).toHaveBeenCalledTimes(2);
  });
});
