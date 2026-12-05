/**
 * Tests for the report flow: rules decide the categories, the violation
 * category needs a rule, a send prints its line and only then offers mute and
 * block, which run the ordinary commands as the reporter.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import type { JSX } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { ReportHost } from './ReportHost';
import { accountKey, type StoredAccount } from '../../accounts/accountStore';
import type { ReportRequest } from '../../state/report';
import { bufferFor } from '../../state/selectors';
import { AppStateProvider, useAppState } from '../../state/StateContext';
import { stateAfter } from '../../test/appSessions';
import { status } from '../../test/fixtures';
import { FOREIGN_WIRE, ORIGIN } from '../../test/homeWindow';
import { server } from '../../test/server';
import { type LineRunner, LineRunnerProvider } from '../../views/LineRunnerContext';
import { STATUS_WINDOW_ID } from '../../windows/model';

/** A stored account of the test instance. */
function stored(id: string, name: string): StoredAccount {
  return {
    key: accountKey(ORIGIN, id),
    origin: ORIGIN,
    accountId: id,
    handle: `${name}@wired.example`,
    token: `${name}-token`,
    refreshToken: null,
    expiresAt: null,
  };
}

const LAIN = stored('1', 'lain');
const BOB = stored('3', 'bob');

const POST = status('q', {
  account: { ...FOREIGN_WIRE, acct: 'smiling@other.example' },
  content: '<p>buy now</p>',
});

const REQUEST: ReportRequest = {
  windowId: STATUS_WINDOW_ID,
  accountKey: LAIN.key,
  account: POST.account,
  posts: [{ status: POST, origin: ORIGIN, checked: true }],
  comment: 'spam',
};

const RULES = [{ id: '2', text: 'No spam.' }];

/** Serves the rules and the report answer; returns the report bodies sent. */
function serve(rules: unknown, code = 200, gate: Promise<void> = Promise.resolve()): unknown[] {
  const sent: unknown[] = [];
  server.use(
    http.get(`${ORIGIN}/api/v1/instance/rules`, () =>
      rules === null
        ? HttpResponse.json({ error: 'Not Found' }, { status: 404 })
        : HttpResponse.json(rules),
    ),
    http.post(`${ORIGIN}/api/v1/reports`, async ({ request }) => {
      sent.push(await request.json());
      await gate;
      return code === 200
        ? HttpResponse.json({ id: '1' })
        : HttpResponse.json({ error: 'Comment too long' }, { status: code });
    }),
  );
  return sent;
}

/** The lines printed into the status window. */
function Printed(): JSX.Element {
  const buffer = bufferFor(useAppState(), STATUS_WINDOW_ID);
  const texts = buffer.lines.map((line) => (line.kind === 'system' ? line.text : ''));
  return <output>{texts.join('\n')}</output>;
}

/** Render the flow for {@link REQUEST} with the overrides, lain active. */
function open(
  overrides: Partial<ReportRequest> = {},
  runner: LineRunner = async () => await Promise.resolve({ ok: true }),
): () => void {
  const onClose = vi.fn<() => void>();
  const initial = stateAfter([{ type: 'accounts', accounts: [LAIN, BOB], activeKey: LAIN.key }]);
  render(
    <AppStateProvider initial={initial}>
      <LineRunnerProvider runner={runner}>
        <ReportHost
          onClose={onClose}
          request={{ ...REQUEST, ...overrides }}
          session={{ origin: ORIGIN, token: 'lain-token' }}
        />
        <Printed />
      </LineRunnerProvider>
    </AppStateProvider>,
  );
  return onClose;
}

/** Press the button called {@link name}. */
function press(name: string): void {
  fireEvent.click(screen.getByRole('button', { name }));
}

const OFFER = 'Also mute or block @smiling@other.example?';

describe(ReportHost, () => {
  it('requires a rule for Breaks server rules, then sends the category and rules', async () => {
    const sent = serve(RULES);
    open();

    fireEvent.click(await screen.findByRole('radio', { name: 'Breaks server rules' }));
    press('Send');

    expect(screen.getByRole('alert')).toHaveTextContent('Check at least one rule.');
    expect(sent).toStrictEqual([]);

    fireEvent.click(screen.getByRole('checkbox', { name: 'No spam.' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Forward to other.example' }));
    press('Send');

    await screen.findByRole('dialog', { name: OFFER });

    expect(sent).toStrictEqual([
      {
        account_id: '2',
        status_ids: ['q'],
        comment: 'spam',
        forward: true,
        category: 'violation',
        rule_ids: ['2'],
      },
    ]);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Report sent to the moderators of wired.example.',
    );
  });

  it('has no categories without rules, and sends once while the hourglass shows', async () => {
    const gate = Promise.withResolvers<undefined>();
    const sent = serve(null, 200, gate.promise);
    const runner = vi.fn<LineRunner>();
    open({}, runner);

    press('Send');
    press('Send');

    expect(screen.getByRole('img', { name: 'Sending the report' })).toBeVisible();
    expect(screen.queryByRole('radio')).toBeNull();

    gate.resolve(undefined);
    await screen.findByRole('dialog', { name: OFFER });

    expect(sent).toStrictEqual([
      { account_id: '2', status_ids: ['q'], comment: 'spam', forward: false },
    ]);
    expect(runner).not.toHaveBeenCalled();
  });

  it('has no categories when the rules cannot be read', async () => {
    let asked = 0;
    server.use(
      http.get(`${ORIGIN}/api/v1/instance/rules`, () => {
        asked += 1;
        return HttpResponse.json({ error: 'Boom' }, { status: 500 });
      }),
    );
    open();

    await waitFor(() => {
      expect(asked).toBe(1);
    });

    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('keeps the dialog and shows the server message on failure', async () => {
    serve([], 422);
    open();

    press('Send');

    const message = await screen.findByRole('alert');

    expect(message).toHaveTextContent('HTTP 422: Comment too long');
    expect(screen.getByRole('dialog', { name: 'Report @smiling@other.example' })).toBeVisible();
  });

  it.each([
    ['Mute', LAIN.key, '/mute @smiling@other.example'],
    ['Block', BOB.key, '/as bob@wired.example /block @smiling@other.example'],
  ])('runs the command of %s as the reporter and closes', async (name, reporter, line) => {
    serve([]);
    const runner = vi.fn<LineRunner>().mockResolvedValue({ ok: true });
    const onClose = open({ accountKey: reporter }, runner);

    press('Send');
    await screen.findByRole('dialog', { name: OFFER });
    press(name);

    await waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    expect(runner).toHaveBeenCalledWith([line]);
  });

  it('shows why an offered command was refused', async () => {
    serve([]);
    const onClose = open({}, async () => await Promise.resolve({ ok: false, message: 'no' }));

    press('Send');
    await screen.findByRole('dialog', { name: OFFER });
    press('Mute');

    const message = await screen.findByRole('alert');

    expect(message).toHaveTextContent('no');
    expect(onClose).not.toHaveBeenCalled();
  });
});
