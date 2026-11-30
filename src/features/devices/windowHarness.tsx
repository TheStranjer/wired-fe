/**
 * Shows the devices window in the tests (WFE-402): a desk under the providers,
 * with a line runner that records what the window runs, and the machine's
 * answer about trust faked. The desk itself comes from the test (this file
 * is production-side and may not import the test helpers).
 */
import { render, screen, within } from '@testing-library/react';
import { type Mock, vi } from 'vitest';

import { DevicesWindow } from './DevicesWindow';
import { I18nProvider } from '../../i18n/I18nProvider';
import { deviceTrust } from '../../matrix/crypto/deviceTrust';
import type { AppState } from '../../state/appState';
import { AppStateProvider } from '../../state/StateContext';
import {
  type LineOutcome,
  type LineRunner,
  LineRunnerProvider,
} from '../../views/LineRunnerContext';

/** The machine's answer about which devices cross-signing trusts, set per test. */
export function trusting(trust: Readonly<Record<string, boolean>> | null): void {
  vi.mocked(deviceTrust).mockResolvedValue(trust === null ? null : new Map(Object.entries(trust)));
}

/** A runner that answers {@link outcome} and records the lines. */
export function runnerAnswering(outcome: LineOutcome): Mock<LineRunner> {
  return vi.fn<LineRunner>(async () => await Promise.resolve(outcome));
}

/** Renders window {@link id} of {@link state} with {@link run} as the line runner. */
export function showWindow(state: AppState, id: string, run: LineRunner): void {
  render(
    <I18nProvider>
      <AppStateProvider initial={state}>
        <LineRunnerProvider runner={run}>
          <DevicesWindow windowId={id} />
        </LineRunnerProvider>
      </AppStateProvider>
    </I18nProvider>,
  );
}

/** The rows of the list, in order. */
export function rows(): readonly HTMLElement[] {
  return within(screen.getByRole('list', { name: 'Sessions' })).getAllByRole('listitem');
}
