/**
 * Shows the verify-this-device window in the tests (WFE-396): lain with a
 * Matrix identity has her window opened as a float, the way the offer and
 * `/verifysession` open it, and it renders under the providers beside a probe
 * that lists the windows still open, to tell when it closes itself or opens the
 * verification. The window's component is handed in, because this layer may
 * not import features. {@link press}, {@link openKinds} and {@link showUnknownWindow} are the recovery
 * harness's.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import type { ComponentType, JSX } from 'react';

import { matrixSetup } from './matrixSession';
import { press } from './recoveryHarness';
import { I18nProvider } from '../i18n/I18nProvider';
import { appReducer } from '../state/reducer';
import { AppStateProvider, useAppState } from '../state/StateContext';
import { verifyDeviceWindowOpen } from '../state/verifyDeviceWindow';
import { windowId } from '../windows/model';

export { openKinds, showUnknownWindow } from './recoveryHarness';
export { press };

/** The component of a window kind, as the kind's definition carries it. */
type WindowComponent = ComponentType<{ readonly windowId: string }>;

/** The kinds of the windows that are open, as one line. */
function Probe(): JSX.Element {
  const kinds = useAppState().windows.windows.map((win) => win.ref.kind);
  return <p role="note">{kinds.join(' ')}</p>;
}

/** Renders {@link Component} for lain's window; {@link detected} false leaves her instance without Matrix, {@link quiet} opens it the way an offer does, without focus. Returns the account key. */
export function showVerifyDevice(
  Component: WindowComponent,
  detected = true,
  quiet = false,
): string {
  const { deps, key } = matrixSetup(detected);
  const open = verifyDeviceWindowOpen(key);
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

/** The field the recovery key is typed in. */
export function field(): HTMLElement {
  return screen.getByRole('textbox', { name: 'Recovery key' });
}

/** Shows lain's window and waits for the choice. Returns the account key. */
export async function showChoice(Component: WindowComponent): Promise<string> {
  const key = showVerifyDevice(Component);
  await screen.findByRole('button', { name: 'Verify with another device' });
  return key;
}

/** Shows lain's window, opens the field for the recovery key and submits {@link text} in it. */
export async function submitKey(Component: WindowComponent, text: string): Promise<void> {
  await showChoice(Component);
  press('Use your recovery key');
  fireEvent.change(field(), { target: { value: text } });
  press('Unlock');
}
