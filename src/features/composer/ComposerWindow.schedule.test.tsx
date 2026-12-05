/**
 * Tests for scheduling from the composer window: the control opens a time
 * field, the button reads `schedule` while a time is set, success prints the
 * local time and clears the box, a time too soon is refused unsent, a bound
 * reply closes, and an edit offers no control.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { openedComposer, WIRED } from './composerSession';
import { ComposerWindow } from './ComposerWindow';
import wired from '../../api/fixtures/scheduled/wired.json';
import type { AppState } from '../../state/appState';
import { AppStateProvider, useAppState } from '../../state/StateContext';
import { status } from '../../test/fixtures';
import { server } from '../../test/server';
import { activeWindow } from '../../windows/model';

const AT = new Date(2026, 11, 5, 10, 0).toISOString();

/** The newest line of the status window, where a closing composer reports. */
function StatusLines() {
  const lines = useAppState().buffers.get('status')?.lines ?? [];
  const last = lines.at(-1);
  return <output>{last?.kind === 'system' ? last.text : ''}</output>;
}

function show(state: AppState = openedComposer()): void {
  render(
    <AppStateProvider initial={state}>
      <ComposerWindow windowId={activeWindow(state.windows).id} />
      <StatusLines />
    </AppStateProvider>,
  );
}

/** Serve a scheduled answer, recording the bodies. */
function serve(): unknown[] {
  const bodies: unknown[] = [];
  server.use(
    http.post(`${WIRED}/api/v1/statuses`, async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json({ ...wired.scheduled, scheduled_at: AT });
    }),
  );
  return bodies;
}

function field(): HTMLElement {
  return screen.getByRole('textbox', { name: 'Post text' });
}

function toggle(): void {
  fireEvent.click(screen.getByRole('button', { name: 'Schedule for later' }));
}

/** Type a post and pick {@link time}. */
function draft(time: string): void {
  fireEvent.change(field(), { target: { value: 'later' } });
  toggle();
  fireEvent.change(screen.getByLabelText('Time to post at'), { target: { value: time } });
}

describe('scheduling in the composer', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 5, 9, 0, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('toggles a time field from the earliest time, and renames the button', () => {
    show();
    toggle();
    const input = screen.getByLabelText('Time to post at');

    expect(input).toHaveAttribute('min', '2026-12-05T09:05');
    expect(screen.getByRole('button', { name: '[ send ]' })).toBeInTheDocument();

    vi.setSystemTime(new Date(2026, 11, 5, 9, 10, 0));
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: '2026-12-05T10:00' } });

    expect(input).toHaveAttribute('min', '2026-12-05T09:15');
    expect(screen.getByRole('button', { name: '[ schedule ]' })).toBeInTheDocument();
    expect(screen.getByText('2026-12-05 10:00')).toBeInTheDocument();
  });

  it('drops the time when toggled off', () => {
    show();
    draft('2026-12-05T10:00');

    toggle();

    expect(screen.queryByLabelText('Time to post at')).toBeNull();
    expect(screen.getByRole('button', { name: '[ send ]' })).toBeInTheDocument();
  });

  it('sends the time, says when and clears the box', async () => {
    const bodies = serve();
    show();
    draft('2026-12-05T10:00');

    fireEvent.click(screen.getByRole('button', { name: '[ schedule ]' }));
    const line = await screen.findByText(/Scheduled for 2026-12-05 10:00\./u);

    expect(line).toBeInTheDocument();
    expect(bodies).toStrictEqual([
      { status: 'later', visibility: 'public', language: 'en', scheduled_at: AT },
    ]);
    expect(field()).toHaveValue('');
    expect(screen.queryByLabelText('Time to post at')).toBeNull();
  });

  it('refuses a time that is too soon without sending', async () => {
    show();
    draft('2026-12-05T09:04');

    fireEvent.click(screen.getByRole('button', { name: '[ schedule ]' }));
    const refusal = await screen.findByText(/the earliest is 2026-12-05 09:05/u);

    expect(refusal).toBeInTheDocument();
    expect(field()).toHaveValue('later');
  });

  it('closes a scheduled reply and says when in the status window', async () => {
    serve();
    const { id } = activeWindow(openedComposer().windows);
    const bound = { status: status('7'), accountKey: null };
    show(
      openedComposer([
        { type: 'composerEdit', windowId: id, patch: { inReplyTo: bound, text: 'later' } },
      ]),
    );
    toggle();
    fireEvent.change(screen.getByLabelText('Time to post at'), {
      target: { value: '2026-12-05T10:00' },
    });

    fireEvent.click(screen.getByRole('button', { name: '[ schedule ]' }));
    const line = await screen.findByText('Scheduled for 2026-12-05 10:00.', { selector: 'output' });

    expect(line).toBeInTheDocument();
  });

  it('offers no schedule while editing', () => {
    const { id } = activeWindow(openedComposer().windows);
    const editing = { status: status('7'), accountKey: null };
    show(openedComposer([{ type: 'composerEdit', windowId: id, patch: { editing } }]));

    expect(screen.queryByRole('button', { name: 'Schedule for later' })).toBeNull();
  });
});
