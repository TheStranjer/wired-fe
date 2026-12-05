/** Tests for the active account's unread count on the status bar (decision 22). */
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { StatusBar } from './StatusBar';
import { initialAppState } from '../state/appState';
import { appReducer } from '../state/reducer';
import { AppStateProvider } from '../state/StateContext';
import { serverCounted } from '../state/unreadCounts';
import { signedInOn } from '../test/backendSessions';
import { LAIN } from '../test/unread';

describe('status bar unread count', () => {
  it("shows the active account's count", () => {
    const state = [
      ...signedInOn(LAIN, null),
      { type: 'unreadCounted', accountKey: LAIN.key, unread: serverCounted('server', 3) } as const,
    ].reduce(appReducer, initialAppState());

    render(
      <AppStateProvider initial={state}>
        <StatusBar attachments={{ pending: [], showMedia: vi.fn() }} pendingKeys={null} />
      </AppStateProvider>,
    );

    expect(screen.getByRole('img', { name: '3 unread notifications' })).toHaveTextContent('(3)');
  });
});
