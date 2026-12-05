/**
 * Tests for reporting through the whole shell (decision 27): the command and
 * the hotkey only open the dialog, nothing is sent, and Escape cancels; the
 * dialog waits behind another modal and needs a signed-in reporter. Startup is
 * mocked.
 */
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Root } from './Root';
import { useReportDialog } from './useReportDialog';
import type { ReportRequest } from '../state/report';
import { AppStateProvider } from '../state/StateContext';
import { seeded, stateAfter } from '../test/appSessions';
import { ACCOUNT, ORIGIN } from '../test/attachmentHarness';
import { status } from '../test/fixtures';
import { FOREIGN_WIRE } from '../test/homeWindow';
import { server } from '../test/server';
import { submit } from '../test/trayHarness';
import { windowId, type WindowRef } from '../windows/model';

vi.mock(import('./startup'), () => ({ runStartup: vi.fn() }));

const HOME: WindowRef = { kind: 'home', accountKey: ACCOUNT.key, target: null };

const POST = status('q', { account: FOREIGN_WIRE });

const TITLE = 'Report @smiling@wired.example';

/** Reports the instance received. */
const SENT: string[] = [];

/** Render the shell over a home window holding one selected post, command line focused. */
function renderRoot(): HTMLElement {
  const initial = stateAfter([
    { type: 'accounts', accounts: [ACCOUNT], activeKey: ACCOUNT.key },
    { type: 'windows', action: { type: 'open', ref: HOME, title: 'home' } },
    { type: 'statuses', windowId: windowId(HOME), statuses: [POST], where: 'newer' },
    { type: 'select', windowId: windowId(HOME), key: 'post:q' },
  ]);
  render(
    <AppStateProvider initial={initial}>
      <Root />
    </AppStateProvider>,
  );
  const line = screen.getByRole('combobox', { name: 'Command line' });
  act(() => {
    line.focus();
  });
  return line;
}

describe('reporting through the shell', () => {
  beforeEach(() => {
    SENT.length = 0;
    server.use(
      http.get(`${ORIGIN}/api/v1/timelines/home`, () => HttpResponse.json([])),
      http.get(`${ORIGIN}/api/v1/custom_emojis`, () => HttpResponse.json([])),
      http.get(`${ORIGIN}/api/v1/instance/rules`, () => HttpResponse.json([])),
      http.post(`${ORIGIN}/api/v1/reports`, () => {
        SENT.push('report');
        return HttpResponse.json({ id: '1' });
      }),
    );
  });

  it('opens the dialog from the hotkey, sends nothing, and Escape cancels', async () => {
    const line = renderRoot();

    fireEvent.keyDown(line, { key: 'b', ctrlKey: true });
    fireEvent.keyDown(line, { key: '!', shiftKey: true });

    const dialog = await screen.findByRole('dialog', { name: TITLE });
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Comment' }), { key: 'Enter' });

    expect(dialog).toBeVisible();
    expect(SENT).toStrictEqual([]);

    fireEvent.keyDown(dialog, { key: 'Escape' });

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens the dialog from the command with the comment prefilled', async () => {
    renderRoot();

    submit('/report a0 buy now');

    await screen.findByRole('dialog', { name: TITLE });

    expect(screen.getByRole('textbox', { name: 'Comment' })).toHaveValue('buy now');
    expect(SENT).toStrictEqual([]);
  });
});

describe(useReportDialog, () => {
  const request: ReportRequest = {
    windowId: windowId(HOME),
    accountKey: ACCOUNT.key,
    account: POST.account,
    posts: [],
    comment: '',
  };

  it.each([
    { name: 'no report', report: null, otherModal: false, shown: false },
    { name: 'a report', report: request, otherModal: false, shown: true },
    { name: 'a report behind another modal', report: request, otherModal: true, shown: false },
    {
      name: 'a report of a signed-out account',
      report: { ...request, accountKey: 'gone' },
      otherModal: false,
      shown: false,
    },
  ])('answers a box for $name only when it may', ({ report, otherModal, shown }) => {
    const { result } = renderHook(() => useReportDialog(otherModal), {
      wrapper: seeded([
        { type: 'accounts', accounts: [ACCOUNT], activeKey: ACCOUNT.key },
        { type: 'report', request: report },
      ]),
    });

    expect(result.current !== null).toBe(shown);
  });
});
