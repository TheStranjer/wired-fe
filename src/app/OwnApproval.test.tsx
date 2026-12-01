/**
 * Tests for the approval of WiredFE's own request (WFE-407): the request is
 * sent once however often the parent renders again, and a refusal prints one
 * status line and ends the overlay.
 */
import { render, screen, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import type { JSX } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { navigateTo } from './navigate';
import { OwnApproval } from './OwnApproval';
import type { StoredAccount } from '../accounts/accountStore';
import { AppStateProvider, useAppState } from '../state/StateContext';
import { server } from '../test/server';
import { STATUS_WINDOW_ID } from '../windows/model';

/** Leaving the page is the one thing these tests only watch. */
vi.mock(import('./navigate'), () => ({ navigateTo: vi.fn() }));

const ORIGIN = 'https://wired.example';
const ACCOUNT: StoredAccount = {
  key: `${ORIGIN}#1`,
  origin: ORIGIN,
  accountId: '1',
  handle: 'lain@wired.example',
  token: 'seeded-token',
  refreshToken: null,
  expiresAt: null,
};
const QUERY = { client_id: 'own-app', scope: 'read', state: 's1' };

/** Answers every approval with {@link status} and counts them. */
function answerWith(status: number, body: unknown): { posts: number } {
  const seen = { posts: 0 };
  server.use(
    http.post(`${ORIGIN}/oauth/authorize`, () => {
      seen.posts += 1;
      return HttpResponse.json(body as Record<string, unknown>, { status });
    }),
  );
  return seen;
}

/** The text of the status window's lines, as a list. */
function StatusLines(): JSX.Element {
  const lines = useAppState().buffers.get(STATUS_WINDOW_ID)?.lines ?? [];
  return (
    <ul aria-label="status lines">
      {lines.map((line) => (
        <li key={line.key}>{line.kind === 'system' ? line.text : ''}</li>
      ))}
    </ul>
  );
}

/** The component under the state provider with {@link onClose}. */
function view(onClose: () => void): JSX.Element {
  return (
    <AppStateProvider>
      <OwnApproval account={ACCOUNT} onClose={onClose} query={QUERY} />
      <StatusLines />
    </AppStateProvider>
  );
}

describe(OwnApproval, () => {
  afterEach(() => {
    vi.mocked(navigateTo).mockClear();
  });

  it('approves once however often it renders and leaves the overlay open on success', async () => {
    const seen = answerWith(200, { redirect_uri: `${ORIGIN}/?code=c&state=s1` });
    const onClose = vi.fn();
    const { rerender } = render(view(onClose));

    rerender(view(vi.fn()));
    await waitFor(() => {
      expect(navigateTo).toHaveBeenCalledExactlyOnceWith(`${ORIGIN}/?code=c&state=s1`);
    });

    expect(seen.posts).toBe(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('prints one status line and closes the overlay when the instance refuses', async () => {
    answerWith(403, { error: 'invalid_scope' });
    const onClose = vi.fn();
    render(view(onClose));

    await waitFor(() => {
      expect(onClose).toHaveBeenCalledExactlyOnceWith();
    });

    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByRole('listitem')).toHaveTextContent(
      /^Matrix was not enabled\. Could not authorize/u,
    );
    expect(navigateTo).not.toHaveBeenCalled();
  });
});
