/**
 * Tests for replaced rooms in the rooms window (WFE-412): a room whose
 * replacement the account has joined is not listed; one whose replacement it
 * has not joined is listed with a "(replaced)" marker, which its accessible
 * name carries too; a live room has no marker.
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { windowKind } from './windowKind';
import { AppStateProvider } from '../../state/StateContext';
import { type RoomsSync, roomsDesk } from '../../test/matrixRooms';

/** Renders lain's rooms window after one sync of {@link sync}. */
function renderSynced(sync: RoomsSync): void {
  const { state, windowId } = roomsDesk(sync);
  const { Component } = windowKind;
  render(
    <AppStateProvider initial={state}>
      <Component windowId={windowId} />
    </AppStateProvider>,
  );
}

describe('the rooms window with a replaced room', () => {
  it('lists only the new room once the account has joined it', () => {
    renderSynced({
      join: { '!old:x': { name: 'QA two', replacedBy: '!new:x' }, '!new:x': { name: 'QA two' } },
    });

    expect(screen.getAllByRole('button', { name: 'QA two' })).toHaveLength(1);
    expect(screen.queryByText('(replaced)')).toBeNull();
  });

  it('marks a replaced room whose replacement the account has not joined', () => {
    renderSynced({ join: { '!old:x': { name: 'QA two', replacedBy: '!new:x' } } });

    expect(screen.getByText('(replaced)')).toBeVisible();
    expect(screen.getByRole('button', { name: 'QA two, replaced' })).toBeVisible();
  });
});
