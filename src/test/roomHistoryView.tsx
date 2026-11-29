/**
 * The view side of the room scrollback tests (WFE-370): a room window (handed
 * in by the test, since test support may not import a feature) beside a button
 * that asks for older events the way `/more` does, the scroll to the top of
 * its log, and a request that stays open until released.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import type { JSX } from 'react';

import type { MessagesPage } from './roomHistory';
import { ROOM_WINDOW, roomSync, textEvent } from './roomWindow';
import type { AppState } from '../state/appState';
import { AppStateProvider, useAppDispatch } from '../state/StateContext';

/** The button that asks the window for older events the way `/more` does. */
function MoreButton(): JSX.Element {
  const dispatch = useAppDispatch();
  return (
    <button
      onClick={() => {
        dispatch({ type: 'requestOlder', windowId: ROOM_WINDOW });
      }}
      type="button"
    >
      more
    </button>
  );
}

/** Shows {@link view}, a room window, on {@link state}, beside the "more" button. */
export function showRoom(state: AppState, view: JSX.Element): void {
  render(
    <AppStateProvider initial={state}>
      <MoreButton />
      {view}
    </AppStateProvider>,
  );
}

/** Scrolls the log to its top. */
export function scrollTop(): void {
  fireEvent.scroll(screen.getByRole('log'));
}

/** A request that stays open until {@link release} is called with its page. */
export function gate(): {
  readonly wait: () => Promise<MessagesPage | null>;
  readonly release: (page: MessagesPage | null) => void;
} {
  let release: (page: MessagesPage | null) => void = () => undefined;
  const pending = new Promise<MessagesPage | null>((resolve) => {
    release = resolve;
  });
  return { wait: async () => await pending, release };
}

/** A room whose timeline starts at `p1`, holding two events. */
export const NEWER = roomSync({ timeline: [textEvent('$2', 'second'), textEvent('$3', 'third')] });
