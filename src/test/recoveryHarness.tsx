/**
 * Shows the recovery window in the tests (WFE-392): lain with a Matrix
 * identity has her recovery window opened as a float, the way the offer and
 * `/recovery` open it, and the window renders under the providers beside a
 * probe that lists the windows still open, to tell when it closes itself. The
 * window's component is handed in, because this layer may not import features.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import type { ComponentType, JSX } from 'react';

import { matrixSetup } from './matrixSession';
import { I18nProvider } from '../i18n/I18nProvider';
import { recoveryWindowOpen } from '../state/recoveryWindow';
import { appReducer } from '../state/reducer';
import { AppStateProvider, useAppState } from '../state/StateContext';
import { windowId } from '../windows/model';

/** The component of a window kind, as the kind's definition carries it. */
type WindowComponent = ComponentType<{ readonly windowId: string }>;

/** The kinds of the windows that are open, as one line. */
function Probe(): JSX.Element {
  const kinds = useAppState().windows.windows.map((win) => win.ref.kind);
  return <p role="note">{kinds.join(' ')}</p>;
}

/** Renders {@link Component} for lain's recovery window; {@link detected} false leaves her instance without Matrix, {@link quiet} opens it the way an offer does, without focus. Returns the account key. */
export function showRecovery(Component: WindowComponent, detected = true, quiet = false): string {
  const { deps, key } = matrixSetup(detected);
  const open = recoveryWindowOpen(key);
  const state = appReducer(deps.getState(), {
    type: 'openPlaced',
    action: open,
    placement: 'float',
    quiet,
  });
  render(
    <I18nProvider>
      <AppStateProvider initial={state}>
        <Component windowId={windowId(open.ref)} />
        <Probe />
      </AppStateProvider>
    </I18nProvider>,
  );
  return key;
}

/** Renders {@link Component} for a window id the desk has no window for. */
export function showUnknownWindow(Component: WindowComponent): void {
  render(
    <I18nProvider>
      <AppStateProvider initial={matrixSetup().deps.getState()}>
        <Component windowId="recovery:-:-" />
      </AppStateProvider>
    </I18nProvider>,
  );
}

/** Presses the button named {@link name}. */
export function press(name: string): void {
  fireEvent.click(screen.getByRole('button', { name }));
}

/** The kinds of the windows open now, as the probe lists them. */
export function openKinds(): string {
  return screen.getByRole('note').textContent;
}
