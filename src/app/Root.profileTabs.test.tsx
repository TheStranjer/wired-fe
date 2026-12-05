/**
 * Tests for the profile tabs through the shell: a tab click runs `/whois` and
 * `]` and `[` cycle the focused profile window's tabs. Startup is mocked; it
 * has its own tests.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { Root } from './Root';
import { capabilitiesOn } from '../capabilities/testCapabilities';
import { initialAppState } from '../state/appState';
import { appReducer } from '../state/reducer';
import { AppStateProvider } from '../state/StateContext';
import { accountOn, signedInOn } from '../test/backendSessions';
import { serveNine } from '../test/profileFeed';
import { server } from '../test/server';
import type { WindowRef } from '../windows/model';

vi.mock(import('./startup'), () => ({ runStartup: vi.fn() }));

const ORIGIN = 'https://wired.example';
const ACCOUNT = accountOn(ORIGIN, 'lain');
const PROFILE: WindowRef = { kind: 'profile', accountKey: ACCOUNT.key, target: '9' };

/** Render the shell with a profile window open. */
function renderRoot(): void {
  // Nine must be found: a failed lookup raises the error box, which takes the keys.
  serveNine(() => HttpResponse.json([]));
  server.use(http.get(`${ORIGIN}/api/v1/custom_emojis`, () => HttpResponse.json([])));
  const state = [
    ...signedInOn(ACCOUNT, capabilitiesOn('wired', [])),
    { type: 'windows', action: { type: 'open', ref: PROFILE, title: '@nine' } } as const,
  ].reduce(appReducer, initialAppState());
  render(
    <AppStateProvider initial={state}>
      <Root />
    </AppStateProvider>,
  );
}

/** The tab named {@link name}, once it is the selected one. */
async function selected(name: string): Promise<HTMLElement> {
  return await screen.findByRole('tab', { name, selected: true });
}

describe('the profile tabs', () => {
  it('switch on a click and cycle with ] and [', async () => {
    renderRoot();
    await selected('Posts');

    fireEvent.click(screen.getByRole('tab', { name: 'Media' }));
    await selected('Media');

    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.keyDown(window, { key: ']' });
    await selected('Posts');
    fireEvent.keyDown(window, { key: ']' });
    await selected('Posts & replies');
    fireEvent.keyDown(window, { key: '[' });
    await selected('Posts');

    expect(screen.getAllByRole('tab', { selected: true })).toHaveLength(1);
  });
});
