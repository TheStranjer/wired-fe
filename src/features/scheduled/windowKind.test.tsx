/**
 * Tests for the scheduled window: soonest first, what a row says, rescheduling
 * under the five-minute rule, cancelling only after asking, the empty state and
 * failures, all through the real commands.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import type { JSX, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { windowKind } from './windowKind';
import { listScheduled } from '../../api/endpoints/scheduledStatuses';
import type { ScheduledStatus } from '../../api/schemas/scheduledStatus';
import { runLines } from '../../commands/runLines';
import { accountWindowOpen } from '../../state/accountWindow';
import { appReducer } from '../../state/reducer';
import { AppStateProvider, useAppDispatch, useAppState } from '../../state/StateContext';
import { runKindPost } from '../../test/kindPost';
import {
  SCHEDULE_LAIN,
  SCHEDULE_ORIGIN,
  scheduleContext,
  scheduledAt,
  scheduleState,
} from '../../test/scheduled';
import { server } from '../../test/server';
import { LineRunnerProvider } from '../../views/LineRunnerContext';
import { activeWindow, windowId } from '../../windows/model';

const LIST = `${SCHEDULE_ORIGIN}/api/v1/scheduled_statuses`;
const OPEN = accountWindowOpen('scheduled', SCHEDULE_LAIN, SCHEDULE_LAIN.key);
const OPENED = appReducer(scheduleState(), { type: 'windows', action: OPEN });

/** The command line the window's buttons run through. */
function Runner({ children }: { readonly children: ReactNode }): JSX.Element {
  const state = useAppState();
  const dispatch = useAppDispatch();
  return (
    <LineRunnerProvider
      runner={async (lines) =>
        await runLines(
          lines,
          scheduleContext(state, dispatch, () => undefined),
        )
      }
    >
      {children}
    </LineRunnerProvider>
  );
}

function show(): void {
  const { Component } = windowKind;
  render(
    <AppStateProvider initial={OPENED}>
      <Runner>
        <Component windowId={windowId(OPEN.ref)} />
      </Runner>
    </AppStateProvider>,
  );
}

function serve(items: readonly ScheduledStatus[]): void {
  server.use(http.get(LIST, () => HttpResponse.json(items)));
}

const FULL: ScheduledStatus = {
  ...scheduledAt('late', 14, 'Open the nExt.'),
  params: { text: 'Open the nExt.', spoiler_text: 'lain', visibility: 'unlisted' },
  media_attachments: [{}, {}],
};
const BARE: ScheduledStatus = {
  ...scheduledAt('soon', 12, 'Close the world.'),
  params: { text: 'Close the world.', spoiler_text: '', visibility: null },
};

/** The first row's button called {@link name}. */
function press(name: string): void {
  const [button] = screen.getAllByRole('button', { name });
  if (button !== undefined) {
    fireEvent.click(button);
  }
}

describe('the scheduled window kind', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 5, 9, 0, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('is titled by its window and posts as its account', async () => {
    const win = activeWindow(OPENED.windows);
    const target = { state: OPENED, win, origin: SCHEDULE_ORIGIN };

    const run = await runKindPost(windowKind, target, 'sup');

    expect(windowKind.topic(win, OPENED)).toBe('scheduled');
    expect(run.result).toBeNull();
  });

  it('lists the posts soonest first with what each holds', async () => {
    serve([FULL, BARE]);
    show();

    await screen.findByText('Close the world.');
    const [first, second] = screen.getAllByRole('listitem');

    expect(first).toHaveTextContent('1. 2026-12-05 12:00');
    expect(first).not.toHaveTextContent(/CW|media|public/u);
    expect(second).toHaveTextContent('2. 2026-12-05 14:00 unlisted');
    expect(second).toHaveTextContent('CW: lain');
    expect(second).toHaveTextContent('+2 media');
  });

  it('says nothing is scheduled', async () => {
    serve([]);
    show();

    const empty = await screen.findByText('Nothing scheduled.');

    expect(empty).toBeInTheDocument();
  });

  it('prints a list that cannot be read', async () => {
    server.use(http.get(LIST, () => HttpResponse.json({ error: 'down' }, { status: 500 })));
    show();

    const failure = await screen.findByText(/down/u);

    expect(failure).toBeInTheDocument();
  });

  it('reschedules under the five-minute rule', async () => {
    serve([BARE]);
    server.use(http.put(`${LIST}/soon`, () => HttpResponse.json(scheduledAt('soon', 16))));
    show();
    await screen.findByText('Close the world.');
    press('Reschedule');
    const input = screen.getByLabelText('New time');

    expect(input).toHaveValue('2026-12-05T12:00');
    expect(input).toHaveAttribute('min', '2026-12-05T09:05');

    fireEvent.change(input, { target: { value: '2026-12-05T09:04' } });
    press('Save time');
    const refusal = await screen.findByText(/the earliest is 2026-12-05 09:05/u);

    expect(refusal).toBeInTheDocument();

    fireEvent.change(input, { target: { value: '2026-12-05T16:00' } });
    press('Save time');
    const moved = await screen.findByText('2026-12-05 16:00');

    expect(moved).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.queryByLabelText('New time')).toBeNull();
    });
  });

  it('asks before cancelling', async () => {
    serve([BARE]);
    const removed = vi.fn<() => void>();
    server.use(
      http.delete(`${LIST}/soon`, () => {
        removed();
        return HttpResponse.json({});
      }),
    );
    show();
    await screen.findByText('Close the world.');
    press('Cancel');
    press('Keep it');

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(removed).not.toHaveBeenCalled();

    press('Cancel');
    press('Cancel the post');
    const empty = await screen.findByText('Nothing scheduled.');

    expect(empty).toBeInTheDocument();
    expect(removed).toHaveBeenCalledExactlyOnceWith();
  });

  it('asks for nothing without a window', () => {
    const { Component } = windowKind;
    render(
      <AppStateProvider initial={OPENED}>
        <Component windowId="gone" />
      </AppStateProvider>,
    );

    expect(screen.getByRole('log', { name: 'scheduled posts' })).toBeEmptyDOMElement();
  });

  it('drops an answer that arrives after the window is gone', async () => {
    serve([BARE]);
    const { Component } = windowKind;
    const view = render(
      <AppStateProvider initial={OPENED}>
        <Component windowId={windowId(OPEN.ref)} />
      </AppStateProvider>,
    );

    view.unmount();
    // A second round trip outlasts the aborted one, which settles at once.
    const after = await listScheduled({ origin: SCHEDULE_ORIGIN, token: null });

    expect(after.ok).toBe(true);
  });
});
