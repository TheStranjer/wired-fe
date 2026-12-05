/**
 * Tests for the notification filters through the shell: a chip click reloads
 * the window with the filter, `]` and `[` cycle it, and the Reactions chip
 * needs the flag. Startup is mocked; it has its own tests.
 */
import { fireEvent, render, screen, within } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Root } from './Root';
import { capabilitiesOn } from '../capabilities/testCapabilities';
import { initialAppState } from '../state/appState';
import { appReducer } from '../state/reducer';
import { AppStateProvider } from '../state/StateContext';
import { accountOn, signedInOn } from '../test/backendSessions';
import { notification, status } from '../test/fixtures';
import { server } from '../test/server';
import type { WindowRef } from '../windows/model';

vi.mock(import('./startup'), () => ({ runStartup: vi.fn() }));

const ORIGIN = 'https://wired.example';
const ACCOUNT = accountOn(ORIGIN, 'lain');
const NOTIFS: WindowRef = { kind: 'notifications', accountKey: ACCOUNT.key, target: null };

/** The type lists the server was asked for, one per request. */
let asked: (readonly string[])[] = [];

/** Render the shell with the notifications window open on a Wired carrying {@link flags}. */
function renderRoot(flags: readonly 'emojiReactions'[]): void {
  const state = [
    ...signedInOn(ACCOUNT, capabilitiesOn('wired', flags)),
    { type: 'windows', action: { type: 'open', ref: NOTIFS, title: 'notifs' } } as const,
  ].reduce(appReducer, initialAppState());
  render(
    <AppStateProvider initial={state}>
      <Root />
    </AppStateProvider>,
  );
}

/** The chip named {@link name}, once it is the pressed one. */
async function pressed(name: string): Promise<HTMLElement> {
  return await screen.findByRole('button', { name, pressed: true });
}

describe('the notification filters', () => {
  beforeEach(() => {
    asked = [];
    server.use(
      http.get(`${ORIGIN}/api/v1/notifications`, ({ request }) => {
        const types = new URL(request.url).searchParams.getAll('types[]');
        asked.push(types);
        const post = types.length > 0 ? status('5', { content: '<p>present day</p>' }) : null;
        return HttpResponse.json([notification(String(asked.length), post)]);
      }),
      http.get(`${ORIGIN}/api/v1/custom_emojis`, () => HttpResponse.json([])),
    );
  });

  it('reloads with the filter a chip chooses, and cycles with ] and [', async () => {
    renderRoot(['emojiReactions']);
    const toolbar = screen.getByRole('toolbar', { name: 'Notification filters' });

    expect(within(toolbar).getAllByRole('button')).toHaveLength(7);

    await screen.findByText(/followed you/u);

    fireEvent.click(within(toolbar).getByRole('button', { name: 'Mentions' }));
    await pressed('Mentions');
    await screen.findByText('present day');

    expect(screen.queryByText(/followed you/u)).toBeNull();
    expect(asked).toStrictEqual([[], ['mention', 'quote']]);
    expect(within(toolbar).getAllByRole('button', { pressed: true })).toHaveLength(1);

    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.keyDown(window, { key: ']' });
    await pressed('Boosts');
    fireEvent.keyDown(window, { key: '[' });
    await pressed('Mentions');
  });

  it('hides Reactions without the flag', () => {
    renderRoot([]);

    expect(screen.getByRole('button', { name: 'All', pressed: true })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reactions' })).toBeNull();
  });
});
