/**
 * Tests for the key-reset screen of the Matrix account window (WFE-356,
 * `org.matrix.cross_signing_reset`): the confirmation, what it sends and what
 * it answers. The instance is answered over MSW.
 */
import { fireEvent, screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { windowKind } from './windowKind';
import { HOMESERVER, showAccount } from '../../test/matrixAccountWindow';
import { server } from '../../test/server';

const { Component } = windowKind;

const RESET = `${HOMESERVER}/api/v1/wired/matrix/cross_signing_reset`;

describe('the cross-signing reset screen', () => {
  it('asks before approving the key reset, then sends the client back (org.matrix.cross_signing_reset)', async () => {
    const bodies: unknown[] = [];
    server.use(
      http.post(RESET, async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json({ expires_at: '2026-11-30T12:10:00Z' });
      }),
    );
    showAccount(Component, { action: 'org.matrix.cross_signing_reset', deviceId: null });

    expect(screen.getByText(/asks to replace your cross-signing keys/u)).toBeInTheDocument();
    expect(bodies).toStrictEqual([]);

    fireEvent.click(screen.getByRole('button', { name: 'Approve key reset' }));

    const done = await screen.findByRole('status');

    expect(done).toHaveTextContent('Return to your Matrix client to finish.');
    expect(bodies).toStrictEqual([{}]);
  });

  it('sends the two-factor code with the approval', async () => {
    const bodies: unknown[] = [];
    server.use(
      http.post(RESET, async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json({ expires_at: 'later' });
      }),
    );
    showAccount(Component, { action: 'org.matrix.cross_signing_reset', deviceId: null });

    fireEvent.change(screen.getByLabelText('Two-factor code, if your account uses one'), {
      target: { value: ' 123456 ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Approve key reset' }));

    await screen.findByRole('status');

    expect(bodies).toStrictEqual([{ mfa_code: '123456' }]);
  });

  it('shows the refusal and keeps the confirmation', async () => {
    server.use(
      http.post(RESET, () => HttpResponse.json({ error: 'MFA required' }, { status: 403 })),
    );
    showAccount(Component, { action: 'org.matrix.cross_signing_reset', deviceId: null });

    fireEvent.click(screen.getByRole('button', { name: 'Approve key reset' }));

    const found = await screen.findByRole('alert');

    expect(found).toHaveTextContent('MFA required');
    expect(screen.getByRole('button', { name: 'Approve key reset' })).toBeInTheDocument();
  });
});
