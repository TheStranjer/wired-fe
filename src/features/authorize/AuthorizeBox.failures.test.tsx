/**
 * Tests for the authorization box when something goes wrong: a returned
 * address that is not safe to follow (script or data) is refused, and a 400,
 * a 403 for an untrusted app or a network failure print their message and
 * offer to close.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { AuthorizeBox } from './AuthorizeBox';
import { ORIGIN, QUERY, mockAuthorize } from '../../test/authorizeServer';
import { server } from '../../test/server';

const HELD = ['read', 'write'];
const SESSION = { origin: ORIGIN, token: 'user-token' };

/** Render the box for the test request. */
function show(onClose = vi.fn(), navigate = vi.fn()): void {
  render(
    <AuthorizeBox
      handle="lain@wired.example"
      heldScopes={HELD}
      navigate={navigate}
      onClose={onClose}
      onWiden={vi.fn()}
      query={QUERY}
      session={SESSION}
    />,
  );
}

/** Click the button named {@link name}. */
function choose(name: string): void {
  fireEvent.click(screen.getByRole('button', { name }));
}

describe('the authorization box failures', () => {
  it.each(['javascript:alert(1)', 'data:text/html,hi'])(
    'refuses the returned address %j',
    async (uri) => {
      mockAuthorize({ decision: { body: { redirect_uri: uri } } });
      const navigate = vi.fn();
      show(vi.fn(), navigate);

      fireEvent.click(await screen.findByRole('button', { name: '[ authorize ]' }));

      const failure = await screen.findByRole('alert');

      expect(failure).toHaveTextContent(/not safe to follow/u);
      expect(navigate).not.toHaveBeenCalled();
    },
  );

  it('explains that the instance has not trusted WiredFE on a 403', async () => {
    mockAuthorize({ decision: { status: 403, body: { error: 'unauthorized_client' } } });
    const onClose = vi.fn();
    show(onClose);

    fireEvent.click(await screen.findByRole('button', { name: '[ authorize ]' }));

    const failure = await screen.findByRole('alert');

    expect(failure).toHaveTextContent(/not marked WiredFE as a trusted app/u);

    choose('[ close ]');

    expect(onClose).toHaveBeenCalledExactlyOnceWith();
  });

  it('prints a refused request and offers to close', async () => {
    mockAuthorize({ info: { status: 400, body: { error: 'invalid_request' } } });
    const onClose = vi.fn();
    show(onClose);

    const failure = await screen.findByRole('alert');

    expect(failure).toHaveTextContent(
      'The instance refused this authorization request: invalid_request',
    );

    choose('[ close ]');

    expect(onClose).toHaveBeenCalledExactlyOnceWith();
  });

  it('prints a network failure', async () => {
    server.use(http.get(`${ORIGIN}/oauth/authorize`, () => HttpResponse.error()));
    show();

    const failure = await screen.findByRole('alert');

    expect(failure).toHaveTextContent(/Network error/u);
  });
});
