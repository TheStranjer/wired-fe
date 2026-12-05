/**
 * Tests for going to a place read elsewhere (decision 22): focusing a pane,
 * switching desktops, opening by placement and never closing anything.
 */
import { describe, expect, it } from 'vitest';

import { goToPlace } from './placeGo';
import type { Placement } from './placement';
import type { AppAction } from './reducer';
import { focusedPane } from './selectors';
import { capabilitiesOn } from '../capabilities/testCapabilities';
import { signedInOn } from '../test/backendSessions';
import { HOME_ID, OPEN_HOME, placeSession } from '../test/placeSync';
import { ACCOUNT } from '../test/readingPlace';
import { shownPanes } from '../windows/desktopPanes';
import { activeDesktop } from '../windows/desktops';
import { STATUS_WINDOW_ID } from '../windows/model';

const SIGNED_IN = signedInOn(ACCOUNT, capabilitiesOn('wired', ['homeMarker']));
const HOME = { accountKey: ACCOUNT.key, timeline: 'home' } as const;
const SPLIT: AppAction = {
  type: 'layout',
  action: { type: 'split', dir: 'row', windowId: STATUS_WINDOW_ID },
};
const NEW_DESKTOP: AppAction = { type: 'layout', action: { type: 'newDesktop' } };

/** A signed-in session after `actions`. */
function session(actions: readonly AppAction[] = []) {
  return placeSession([...SIGNED_IN, ...actions]);
}

/** What the going left on the active desktop. */
function shown(going: ReturnType<typeof session>) {
  const state = going.getState();
  return {
    desktop: state.layout.active,
    focused: focusedPane(state)?.windowId,
    panes: shownPanes(activeDesktop(state.layout)).map((pane) => pane.windowId),
    windows: state.windows.windows.length,
  };
}

describe(goToPlace, () => {
  it('focuses the pane that shows the home', () => {
    const going = session([OPEN_HOME, SPLIT]);

    goToPlace(going, ACCOUNT.key, '30');

    expect(shown(going)).toStrictEqual({
      desktop: 0,
      focused: HOME_ID,
      panes: [HOME_ID, STATUS_WINDOW_ID],
      windows: 2,
    });
    expect(going.keeper.current(HOME)).toBe('30');
    expect(going.screens.jumpOf(HOME_ID)).toStrictEqual({
      accountKey: ACCOUNT.key,
      place: '30',
      catchUp: false,
    });
  });

  it('asks a filled window to catch up if it must', () => {
    const going = session([OPEN_HOME, { type: 'load', windowId: HOME_ID, load: 'loaded' }]);

    goToPlace(going, ACCOUNT.key, '30');

    expect(going.screens.jumpOf(HOME_ID)?.catchUp).toBe(true);
  });

  it('switches to the desktop that shows the home', () => {
    const going = session([OPEN_HOME, NEW_DESKTOP]);

    goToPlace(going, ACCOUNT.key, '30');

    expect(shown(going)).toStrictEqual({
      desktop: 0,
      focused: HOME_ID,
      panes: [HOME_ID],
      windows: 2,
    });
  });

  it('prefers a pane on the active desktop', () => {
    const going = session([
      OPEN_HOME,
      NEW_DESKTOP,
      { type: 'layout', action: { type: 'split', dir: 'row', windowId: HOME_ID } },
    ]);

    goToPlace(going, ACCOUNT.key, '30');

    expect(shown(going).desktop).toBe(1);
  });

  it.each<readonly [Placement, number]>([
    ['here', 0],
    ['hidden', 0],
    ['vsplit', 0],
    ['float', 1],
  ])('opens the home beside what is shown when it opens %s', (openIn, floats) => {
    const going = session([{ type: 'settings', settings: { openIn } }]);

    goToPlace(going, ACCOUNT.key, '30');

    expect(shown(going)).toStrictEqual({
      desktop: 0,
      focused: HOME_ID,
      panes: [STATUS_WINDOW_ID, HOME_ID],
      windows: 2,
    });
    expect(activeDesktop(going.getState().layout).floats).toHaveLength(floats);
  });

  it('does nothing for an account signed out meanwhile', () => {
    const going = session();
    const before = going.getState();

    goToPlace(going, 'nobody', '30');

    expect(going.getState()).toBe(before);
  });
});
