/**
 * Shows the verification window of a session in the tests (WFE-399): the
 * session goes into the verification store, its window is opened as a float
 * the way an incoming request opens it, and the window renders under the
 * providers with whatever the test puts beside it (a placement probe, to tell
 * when the window closes itself).
 */
import { fireEvent, render, screen } from '@testing-library/react';
import type { JSX, ReactNode } from 'react';

import { windowKind } from './windowKind';
import { I18nProvider } from '../../i18n/I18nProvider';
import type { VerificationSession } from '../../matrix/crypto/verification';
import type { Entry } from '../../matrix/crypto/verificationStore';
import { putSession } from '../../matrix/crypto/verificationTestKit';
import { initialAppState } from '../../state/appState';
import { appReducer } from '../../state/reducer';
import { AppStateProvider } from '../../state/StateContext';
import { verificationWindowOpen } from '../../state/verificationWindow';
import { windowId } from '../../windows/model';

/** The account the tests' sessions belong to. */
export const ACCOUNT_KEY = 'acct';

/** The providers over the window of {@link props.id} and whatever {@link props.extra} puts beside it. */
function Desk(props: {
  readonly state: ReturnType<typeof initialAppState>;
  readonly id: string;
  readonly extra: ReactNode;
}): JSX.Element {
  const { Component } = windowKind;
  return (
    <I18nProvider>
      <AppStateProvider initial={props.state}>
        <Component windowId={props.id} />
        {props.extra}
      </AppStateProvider>
    </I18nProvider>
  );
}

/** Renders the window of {@link session}, which the module may not know, with {@link extra} beside it. */
export function showWindowOf(session: VerificationSession, extra: ReactNode = null): void {
  const open = verificationWindowOpen(ACCOUNT_KEY, session.id, session.otherUser);
  const state = appReducer(initialAppState(), {
    type: 'openPlaced',
    action: open,
    placement: 'float',
  });
  render(<Desk state={state} id={windowId(open.ref)} extra={extra} />);
}

/** Puts {@link session} into the verification store and renders its window; the entry moves the session on. */
export function showVerification(session: VerificationSession, extra: ReactNode = null): Entry {
  const entry = putSession(ACCOUNT_KEY, session);
  showWindowOf(session, extra);
  return entry;
}

/** Renders the verification window of a window id the desk has no window for. */
export function showUnknownWindow(): void {
  render(<Desk state={initialAppState()} id="verification:-:-" extra={null} />);
}

/** Presses the button named {@link name}. */
export function press(name: string): void {
  fireEvent.click(screen.getByRole('button', { name }));
}

/** The names of the buttons the window offers. */
export function buttons(): readonly string[] {
  return screen.getAllByRole('button').map((button) => button.textContent);
}
