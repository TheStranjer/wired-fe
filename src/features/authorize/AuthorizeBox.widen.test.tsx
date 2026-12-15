/**
 * Tests for the authorization box when the session's scopes fall short of the
 * request (WFE-518): it offers a wider sign-in instead of Authorize and sends
 * no decision; a request nothing can cover offers only a way out.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { AuthorizeBox } from './AuthorizeBox';
import { INFO, ORIGIN, QUERY, mockAuthorize } from '../../test/authorizeServer';

const SESSION = { origin: ORIGIN, token: 'user-token' };
const USUAL = ['read', 'write', 'follow', 'push'];

/** Render the box with the session holding {@link held}. */
function show(held: readonly string[], onClose = vi.fn(), onWiden = vi.fn()): void {
  render(
    <AuthorizeBox
      handle="lain@wired.example"
      heldScopes={held}
      navigate={vi.fn()}
      onClose={onClose}
      onWiden={onWiden}
      query={QUERY}
      session={SESSION}
    />,
  );
}

describe('the authorization box with too few scopes', () => {
  it('offers a wider sign-in, never Authorize, and sends no decision', async () => {
    const seen = mockAuthorize({
      info: { body: { ...INFO, scopes: [...USUAL, 'admin:read', 'admin:write'] } },
    });
    const onWiden = vi.fn();
    const onClose = vi.fn();
    show(USUAL, onClose, onWiden);

    const message = await screen.findByText(/Sign in again to grant them/u);

    expect(message).toHaveTextContent(
      'Cool App asks for permissions this sign-in does not hold (admin:read admin:write).',
    );
    expect(screen.queryByRole('button', { name: '[ authorize ]' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '[ sign in again ]' }));

    expect(onWiden).toHaveBeenCalledExactlyOnceWith(message.textContent);
    expect(seen.body).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: '[ cancel ]' }));

    expect(onClose).toHaveBeenCalledExactlyOnceWith();
  });

  it('still asks when the held scopes cover the request', async () => {
    mockAuthorize();
    show(USUAL);

    const authorize = await screen.findByRole('button', { name: '[ authorize ]' });

    expect(authorize).toBeVisible();
    expect(screen.queryByRole('button', { name: '[ sign in again ]' })).not.toBeInTheDocument();
  });

  it('only closes when no sign-in could cover the request', async () => {
    mockAuthorize({ info: { body: { ...INFO, scopes: ['read', 'admin'] } } });
    const onClose = vi.fn();
    show(USUAL, onClose);

    const alert = await screen.findByRole('alert');

    expect(alert).toHaveTextContent('Cool App asks for permissions WiredFE cannot grant (admin).');
    expect(screen.queryByRole('button', { name: '[ sign in again ]' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '[ close ]' }));

    expect(onClose).toHaveBeenCalledExactlyOnceWith();
  });
});
