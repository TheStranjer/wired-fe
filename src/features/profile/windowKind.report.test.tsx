/**
 * Tests for the profile window's menu (decision 26): Report @user… runs
 * `/report` for someone else's profile, and your own has no menu.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { windowKind } from './windowKind';
import { AppStateProvider } from '../../state/StateContext';
import { stateAfter } from '../../test/appSessions';
import { ACCOUNT, ORIGIN } from '../../test/attachmentHarness';
import { FOREIGN_WIRE } from '../../test/homeWindow';
import { server } from '../../test/server';
import { type PostActions, PostActionsProvider } from '../../views/PostActionsContext';
import { windowId, type WindowRef } from '../../windows/model';

/** Open the profile window of account {@link id}; returns the spy its lines run through. */
function openProfile(id: string): PostActions['run'] {
  server.use(
    http.get(`${ORIGIN}/api/v1/accounts/${id}`, () => HttpResponse.json({ ...FOREIGN_WIRE, id })),
    http.get(`${ORIGIN}/api/v1/accounts/relationships`, () => HttpResponse.json([])),
    http.get(`${ORIGIN}/api/v1/accounts/${id}/statuses`, () => HttpResponse.json([])),
  );
  const ref: WindowRef = { kind: 'profile', accountKey: ACCOUNT.key, target: id };
  const initial = stateAfter([
    { type: 'accounts', accounts: [ACCOUNT], activeKey: ACCOUNT.key },
    { type: 'windows', action: { type: 'open', ref, title: '@smiling' } },
  ]);
  const run = vi.fn<PostActions['run']>();
  render(
    <AppStateProvider initial={initial}>
      <PostActionsProvider actions={{ linesFor: () => ({}), run }}>
        <windowKind.Component windowId={windowId(ref)} />
      </PostActionsProvider>
    </AppStateProvider>,
  );
  return run;
}

describe('the profile menu', () => {
  it('runs /report for the account', async () => {
    const run = openProfile('2');

    fireEvent.click(
      await screen.findByRole('button', { name: 'More actions for @smiling@wired.example' }),
    );
    fireEvent.click(screen.getByRole('menuitem', { name: 'Report @smiling@wired.example…' }));

    expect(run).toHaveBeenCalledWith({
      line: '/report @smiling@wired.example',
      prefill: false,
    });
  });

  it('is absent from your own profile', async () => {
    openProfile(ACCOUNT.accountId);

    await screen.findByText(/Smiling Man/u);

    expect(screen.queryByRole('button', { name: /More actions/u })).toBeNull();
  });
});
