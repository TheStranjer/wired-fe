/**
 * The scrobble window kind: its definition, its title as topic, and that it
 * survives a saved desk.
 */
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { windowKind } from './windowKind';
import { WIRED_CAPABILITIES } from '../../capabilities/testCapabilities';
import { DeskSnapshotSchema } from '../../state/deskSchema';
import { toSnapshot } from '../../state/deskSnapshot';
import { resolvePlacement } from '../../state/placement';
import { scrobbleState } from '../../test/scrobble';
import { activeWindow } from '../../windows/model';

describe('the scrobble window kind', () => {
  it('is titled for its account and takes posts', () => {
    const state = scrobbleState(WIRED_CAPABILITIES);

    expect(windowKind.kind).toBe('scrobble');
    expect(windowKind.onPost).toBeTypeOf('function');
    expect(windowKind.topic(activeWindow(state.windows), state)).toBe(
      'scrobble · @lain@wired.example',
    );
  });

  it('is kept by a saved desk', () => {
    const saved = v.parse(DeskSnapshotSchema, toSnapshot(scrobbleState(WIRED_CAPABILITIES), 1));

    expect(saved.windows.map((win) => win.ref.kind)).toStrictEqual(['scrobble']);
  });

  it('takes a placement of its own', () => {
    const { settings } = scrobbleState(WIRED_CAPABILITIES);
    const chosen = { ...settings, openInByKind: { scrobble: 'float' as const } };

    expect(resolvePlacement(chosen, 'scrobble', null)).toBe('float');
    expect(resolvePlacement(chosen, 'scrobble', 'vsplit')).toBe('vsplit');
  });
});
