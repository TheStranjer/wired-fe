/**
 * Renders a room window over an app state the test can go on feeding (WFE-377):
 * `deliver` hands the reducer one more `/sync` of the room, `dispatch` any
 * other action, each inside `act` so the window has re-rendered by the time
 * they return. The window itself is passed in, as this layer may not import
 * a feature.
 */
import { act, render } from '@testing-library/react';
import { useEffect } from 'react';
import type { JSX } from 'react';

import { type RoomSync, roomSynced } from './roomWindow';
import type { AppState } from '../state/appState';
import type { AppAction } from '../state/reducer';
import { AppStateProvider, useAppDispatch } from '../state/StateContext';

/** What a test can do to the rendered room window. */
export type RoomView = {
  readonly dispatch: (action: AppAction) => void;
  readonly deliver: (sync: RoomSync) => void;
};

/** Hands the provider's dispatch to {@link RoomView}'s owner. */
function Tap(props: {
  readonly onDispatch: (dispatch: (action: AppAction) => void) => void;
}): null {
  const { onDispatch } = props;
  const dispatch = useAppDispatch();
  useEffect(() => {
    onDispatch(dispatch);
  }, [dispatch, onDispatch]);
  return null;
}

/** Renders {@link window}, the room window, over {@link state}. */
export function renderRoom(state: AppState, window: JSX.Element): RoomView {
  const taps: ((action: AppAction) => void)[] = [];
  render(
    <AppStateProvider initial={state}>
      <Tap onDispatch={(dispatch) => taps.push(dispatch)} />
      {window}
    </AppStateProvider>,
  );
  const dispatch = (action: AppAction): void => {
    act(() => {
      taps.at(-1)?.(action);
    });
  };
  return {
    dispatch,
    deliver: (sync) => {
      dispatch(roomSynced(sync));
    },
  };
}
