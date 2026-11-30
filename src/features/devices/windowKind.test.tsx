/**
 * Tests for the `devices` window kind (WFE-402): it registers under its kind,
 * its topic line is the window's title, and it takes no posts.
 */
import { describe, expect, it } from 'vitest';

import { windowKind } from './windowKind';
import { DEVICES_WINDOW, devicesDesk } from '../../test/devicesDesk';

describe('the devices window kind', () => {
  it('is the devices kind and takes no posts', () => {
    expect(windowKind.kind).toBe('devices');
    expect(windowKind.onPost).toBeUndefined();
  });

  it('words the topic line with the window title', () => {
    const state = devicesDesk();
    const win = state.windows.windows.find((candidate) => candidate.id === DEVICES_WINDOW);

    expect(win === undefined ? null : windowKind.topic(win, state)).toBe('devices');
  });
});
