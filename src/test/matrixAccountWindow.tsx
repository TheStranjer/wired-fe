/**
 * Shows the Matrix account window of a request in the tests (WFE-356): lain's
 * desk with the window opened the way the route opens it, rendered under the
 * providers beside a probe that names the active window, to tell what a button
 * opened. The window's component comes from the test, because this layer may
 * not import the feature.
 */
import { render } from '@testing-library/react';
import type { ComponentType, JSX } from 'react';

import { ACCOUNT, roomDesk } from './roomWindow';
import { I18nProvider } from '../i18n/I18nProvider';
import type { MatrixAccountRequest } from '../lib/matrixAccountRoute';
import { initialAppState } from '../state/appState';
import { matrixAccountWindowOpen } from '../state/matrixAccountWindow';
import { appReducer } from '../state/reducer';
import { AppStateProvider, useAppState } from '../state/StateContext';
import { activeWindow, windowId } from '../windows/model';

/** The component of one window, as the window kind's definition holds it. */
type WindowComponent = ComponentType<{ readonly windowId: string }>;

/** The region name of the probe that names the active window. */
export const ACTIVE_PROBE = 'active window';

/** The homeserver the tests' account is on. */
export const HOMESERVER = ACCOUNT.origin;

/** The title of the active window, in a region named {@link ACTIVE_PROBE}. */
function ActiveProbe(): JSX.Element {
  return <section aria-label={ACTIVE_PROBE}>{activeWindow(useAppState().windows).title}</section>;
}

/** Renders {@link Component} on the window of {@link request} for lain; one without a Matrix account when {@link signedIn} is false. */
export function showAccount(
  Component: WindowComponent,
  request: MatrixAccountRequest,
  signedIn = true,
): void {
  const open = matrixAccountWindowOpen(ACCOUNT.key, request);
  const state = appReducer(signedIn ? roomDesk() : initialAppState(), {
    type: 'openPlaced',
    action: open,
    placement: 'float',
  });
  render(
    <I18nProvider>
      <AppStateProvider initial={state}>
        <Component windowId={windowId(open.ref)} />
        <ActiveProbe />
      </AppStateProvider>
    </I18nProvider>,
  );
}

/** Renders {@link Component} on the id of a window the desk does not have. */
export function showMissingWindow(Component: WindowComponent): void {
  render(
    <I18nProvider>
      <AppStateProvider initial={initialAppState()}>
        <Component windowId="matrixAccount:-:-" />
      </AppStateProvider>
    </I18nProvider>,
  );
}
