/**
 * The catch-ups of the windows no pane draws (decision 21): hidden ones and
 * those of other desktops have no loader mounted, so each gets its kind's
 * `CatchUp`, which draws nothing and only answers the asks. A drawn window's
 * own loader answers for itself. On a mobile device only the focused pane is
 * drawn (./MobileDesktop).
 */

import type { JSX } from 'react';

import { WINDOW_KINDS } from './loadedKinds';
import { DEVICE_CLASS } from './readDeviceClass';
import type { DeviceClass } from '../lib/deviceClass';
import { useAppState } from '../state/StateContext';
import { shownPanes } from '../windows/desktopPanes';
import { type DesktopsState, activeDesktop } from '../windows/desktops';
import type { WindowState } from '../windows/model';

/** The ids of the windows on screen. */
function drawnWindows(layout: DesktopsState, deviceClass: DeviceClass): ReadonlySet<string> {
  const desktop = activeDesktop(layout);
  const panes = shownPanes(desktop);
  if (deviceClass !== 'mobile') {
    return new Set(panes.map((pane) => pane.windowId));
  }
  const one = panes.find((pane) => pane.paneId === desktop.focusedPaneId) ?? panes[0];
  return new Set(one === undefined ? [] : [one.windowId]);
}

/** One undrawn window's catch-up; nothing for a kind that never catches up. */
function Undrawn({ win }: { readonly win: WindowState }): JSX.Element | null {
  const CatchUp = WINDOW_KINDS.get(win.ref.kind)?.CatchUp;
  return CatchUp === undefined ? null : <CatchUp windowId={win.id} />;
}

/** Every undrawn window's catch-up. */
export function UndrawnCatchUps(props: { readonly deviceClass?: DeviceClass }): JSX.Element {
  const { deviceClass = DEVICE_CLASS } = props;
  const { layout, windows } = useAppState();
  const drawn = drawnWindows(layout, deviceClass);
  return (
    <>
      {windows.windows
        .filter((win) => !drawn.has(win.id))
        .map((win) => (
          <Undrawn key={win.id} win={win} />
        ))}
    </>
  );
}
