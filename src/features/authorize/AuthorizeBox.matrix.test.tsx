/**
 * Tests for what the authorization box shows of a Matrix client (WFE-350):
 * Matrix scopes in words beside Mastodon ones, an unknown or hostile Matrix
 * scope as plain text, and the name, site host and logo address a dynamically
 * registered client gave, with nothing remote loaded.
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { AuthorizeBox } from './AuthorizeBox';
import { INFO, ORIGIN, QUERY, mockAuthorize } from '../../test/authorizeServer';

const SESSION = { origin: ORIGIN, token: 'user-token' };

/** Render the box for the test request and wait for the question. */
async function open(): Promise<void> {
  render(
    <AuthorizeBox
      handle="lain@wired.example"
      navigate={vi.fn()}
      onClose={vi.fn()}
      query={QUERY}
      session={SESSION}
    />,
  );
  await screen.findByRole('button', { name: '[ authorize ]' });
}

describe('the authorization box for a Matrix client', () => {
  it('shows Matrix scopes in words next to Mastodon ones', async () => {
    const scopes = [
      'read',
      'urn:matrix:client:api:*',
      'urn:matrix:org.matrix.msc2967.client:device:DEV1',
    ];
    mockAuthorize({ info: { body: { ...INFO, scopes } } });

    await open();

    expect(screen.getByText('Read everything you can see (read)')).toBeInTheDocument();
    expect(screen.getByText(/^Use your Matrix account/u)).toBeInTheDocument();
    expect(screen.getByText(/^Sign in as device DEV1 /u)).toBeInTheDocument();
  });

  it('lists an unknown Matrix scope and a hostile device id as text', async () => {
    const scopes = ['urn:matrix:client:device:<img src=x onerror=alert(1)>', 'urn:matrix:client:x'];
    mockAuthorize({ info: { body: { ...INFO, scopes } } });

    await open();

    expect(screen.getAllByText(/^Other Matrix access/u)).toHaveLength(2);
    expect(screen.getByText(/<img src=x onerror=alert\(1\)>/u)).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('shows the name, site host and logo address a registered client gave', async () => {
    const app = {
      name: 'Element',
      client_name: 'Element Web',
      client_uri: 'https://app.element.example/some/path',
      logo_uri: 'https://app.element.example/logo.png',
    };
    mockAuthorize({ info: { body: { ...INFO, app } } });

    await open();

    expect(screen.getByRole('heading', { name: 'Authorize Element Web?' })).toBeInTheDocument();
    expect(screen.getByText('Site: app.element.example')).toBeInTheDocument();
    expect(screen.getByText('Logo: https://app.element.example/logo.png')).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('leaves out a site and a logo that are not http(s)', async () => {
    const app = {
      name: 'Odd',
      client_uri: 'javascript:alert(1)',
      logo_uri: 'data:image/png;base64,AAAA',
    };
    mockAuthorize({ info: { body: { ...INFO, app } } });

    await open();

    expect(screen.queryByText(/Site:/u)).not.toBeInTheDocument();
    expect(screen.queryByText(/Logo:/u)).not.toBeInTheDocument();
  });
});
