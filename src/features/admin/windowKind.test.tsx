/**
 * The admin window kind: its definition, its title as topic, that it draws
 * for an account, and that it survives a saved desk and takes a placement.
 */
import { render, screen } from '@testing-library/react';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { windowKind } from './windowKind';
import { WIRED_CAPABILITIES } from '../../capabilities/testCapabilities';
import { DeskSnapshotSchema } from '../../state/deskSchema';
import { toSnapshot } from '../../state/deskSnapshot';
import { resolvePlacement } from '../../state/placement';
import { AppStateProvider } from '../../state/StateContext';
import { ADMIN_WINDOW, adminState, serveAdmin } from '../../test/adminDesk';
import { activeWindow } from '../../windows/model';

describe('the admin window kind', () => {
  it('is titled admin and takes posts', () => {
    const state = adminState(WIRED_CAPABILITIES);

    expect(windowKind.kind).toBe('admin');
    expect(windowKind.onPost).toBeTypeOf('function');
    expect(windowKind.topic(activeWindow(state.windows), state)).toBe('admin');
  });

  it('draws for an account', async () => {
    serveAdmin();
    render(
      <AppStateProvider initial={adminState(WIRED_CAPABILITIES)}>
        <windowKind.Component windowId={ADMIN_WINDOW} />
      </AppStateProvider>,
    );

    await expect(screen.findByRole('radio', { name: /^Off/u })).resolves.toBeInTheDocument();
  });

  it('is kept by a saved desk', () => {
    const saved = v.parse(DeskSnapshotSchema, toSnapshot(adminState(WIRED_CAPABILITIES), 1));

    expect(saved.windows.map((win) => win.ref.kind)).toStrictEqual(['admin']);
  });

  it('takes a placement of its own', () => {
    const { settings } = adminState(WIRED_CAPABILITIES);
    const chosen = { ...settings, openInByKind: { admin: 'float' as const } };

    expect(resolvePlacement(chosen, 'admin', null)).toBe('float');
    expect(resolvePlacement(chosen, 'admin', 'vsplit')).toBe('vsplit');
  });
});
