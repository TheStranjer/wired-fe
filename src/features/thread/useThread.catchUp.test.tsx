/**
 * Tests for catching a thread up (decision 21): its context is read again and
 * new replies join; a failure prints and changes nothing else.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import type { JSX } from 'react';
import { describe, expect, it } from 'vitest';

import { useThread } from './useThread';
import { AppStateProvider } from '../../state/StateContext';
import { CatchUpButton, gate, Hideable } from '../../test/catchUp';
import { Probe, lines } from '../../test/feedHost';
import { status } from '../../test/fixtures';
import { server } from '../../test/server';
import { ORIGIN, serveThread, THREAD_WINDOW, threadState } from '../../test/threadWindow';

function Loader(): JSX.Element {
  useThread(THREAD_WINDOW);
  return <span />;
}

/** The loaded thread window. */
async function open(): Promise<void> {
  serveThread();
  render(
    <AppStateProvider initial={threadState()}>
      <Hideable>
        <Loader />
      </Hideable>
      <CatchUpButton windowId={THREAD_WINDOW} />
      <Probe windowId={THREAD_WINDOW} />
    </AppStateProvider>,
  );
  await screen.findByText('load:loaded exhausted:true');
}

/** Nothing to wait for before answering. */
async function atOnce(): Promise<void> {
  await Promise.resolve();
}

/** Answer the context with one new reply, `9`, once `before` has resolved. */
function serveReply(before: () => Promise<void> = atOnce): void {
  server.use(
    http.get(`${ORIGIN}/api/v1/statuses/5/context`, async () => {
      await before();
      return HttpResponse.json({ ancestors: [], descendants: [status('9')] });
    }),
  );
}

function catchUp(): void {
  fireEvent.click(screen.getByRole('button', { name: 'catch up' }));
}

describe('catching a thread up', () => {
  it('adds a new reply at the bottom', async () => {
    await open();
    serveReply();

    catchUp();

    await waitFor(() => {
      expect(lines()).toHaveTextContent(/7@[^|]+\| 9@/u);
    });
  });

  it('prints a failure and leaves the load as it was', async () => {
    await open();
    serveThread({ context: true });

    catchUp();

    await waitFor(() => {
      expect(lines()).toHaveTextContent('system HTTP 500: Boom');
    });

    expect(screen.getByText('load:loaded exhausted:true')).toBeInTheDocument();
  });

  it('reports nothing once the window is gone', async () => {
    await open();
    const reached = gate();
    const held = gate();
    serveReply(async () => {
      reached.open();
      await held.opened;
    });

    catchUp();
    await reached.opened;
    fireEvent.click(screen.getByRole('button', { name: 'hide' }));
    held.open();

    expect(lines()).not.toHaveTextContent('9@');
  });
});
