/**
 * What the Matrix whois tests share (WFE-379, AGENTS.md "Testing"): the whois
 * window rendered over a desk with a line runner the test hands in, a runner
 * that answers a fixed outcome, and the names of the action buttons. It sits
 * beside the window because it needs the profile window kind, which
 * `src/test` may not import; the desk and the homeserver are `src/test/whoisDesk`.
 */
import { render, screen, within } from '@testing-library/react';
import { type Mock, vi } from 'vitest';

import { windowKind } from './windowKind';
import type { AppState } from '../../state/appState';
import { matrixWhoisOpen } from '../../state/matrixWhois';
import { appReducer } from '../../state/reducer';
import { AppStateProvider } from '../../state/StateContext';
import {
  type LineOutcome,
  type LineRunner,
  LineRunnerProvider,
} from '../../views/LineRunnerContext';

/** Whom a whois is about: the account, the user and the room it was asked for from (null for none). */
type WhoisAbout = {
  readonly accountKey: string;
  readonly userId: string;
  readonly roomId: string | null;
};

/** A runner that answers {@link outcome} and records the lines. */
export function runnerAnswering(outcome: LineOutcome): Mock<LineRunner> {
  return vi.fn<LineRunner>(async () => await Promise.resolve(outcome));
}

/** Show the whois window {@link about} describes, opened on {@link base}, with lines run by {@link run}. */
export function showWhois(
  base: AppState,
  about: WhoisAbout,
  run: LineRunner = runnerAnswering({ ok: true }),
): void {
  const { accountKey, userId, roomId } = about;
  const state = appReducer(base, {
    type: 'windows',
    action: matrixWhoisOpen(accountKey, { userId, roomId }),
  });
  const Body = windowKind.Component;
  render(
    <AppStateProvider initial={state}>
      <LineRunnerProvider runner={run}>
        <Body windowId={state.windows.activeId} />
      </LineRunnerProvider>
    </AppStateProvider>,
  );
}

/** The names of the buttons in the actions group. */
export function actionNames(): readonly string[] {
  return within(screen.getByRole('group', { name: 'Actions' }))
    .queryAllByRole('button')
    .map((button) => button.textContent);
}
