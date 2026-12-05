/**
 * The editProfile window kind: its definition, its title as topic, and that it
 * survives a saved desk.
 */
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { windowKind } from './windowKind';
import { DeskSnapshotSchema } from '../../state/deskSchema';
import { toSnapshot } from '../../state/deskSnapshot';
import { editorState } from '../../test/editProfile';
import { activeWindow } from '../../windows/model';

describe('the editProfile window kind', () => {
  it('is titled for its account and takes posts', () => {
    const state = editorState();

    expect(windowKind.kind).toBe('editProfile');
    expect(windowKind.onPost).toBeTypeOf('function');
    expect(windowKind.topic(activeWindow(state.windows), state)).toBe(
      'edit profile · @lain@wired.example',
    );
  });

  it('opens one window per account, which a saved desk keeps', () => {
    const state = editorState();

    expect(state.windows.windows).toHaveLength(2);

    const saved = v.parse(DeskSnapshotSchema, toSnapshot(state, 1));

    expect(saved.windows.map((win) => win.ref.kind)).toStrictEqual(['editProfile']);
  });
});
