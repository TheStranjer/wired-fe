/**
 * The reading place read on another device (decision 22): checks when the
 * reader returns to the tab, answers `/place`, and asks one account at a time.
 * Like the other shell modals, the question waits while another box holds the
 * keyboard. Root renders what the hook hands back.
 */
import { type JSX, useEffect, useState } from 'react';

import { answerRequest, check, type NamedAsk, type PlaceDeps } from './placeAnswers';
import { PlaceAskDialog } from './PlaceAskDialog';
import { watchReturn } from './watchReturn';
import { goToPlace } from '../state/placeGo';
import { useRefreshDeps } from '../state/RefreshContext';
import { accountByKey } from '../state/selectors';
import { useAppDispatch, useAppState } from '../state/StateContext';
import { useReadingPlaces } from '../views/ReadingPlaces';

/** The questions waiting, and what answering them works with; null where no places are kept. */
function usePlaceDeps(): readonly [readonly NamedAsk[], PlaceDeps | null] {
  const places = useReadingPlaces();
  const refresh = useRefreshDeps();
  const dispatch = useAppDispatch();
  const [asks, setAsks] = useState<readonly NamedAsk[]>([]);
  const [deps] = useState<PlaceDeps | null>(() =>
    places === null
      ? null
      : {
          keeper: places.keeper,
          screens: places.screens,
          getState: places.getState,
          refresh,
          dispatch,
          queue: setAsks,
        },
  );
  return [asks, deps];
}

/** Check on return, and answer the requests `/place` makes. */
function usePlaceTriggers(deps: PlaceDeps | null): void {
  const { placeRequest } = useAppState();
  const dispatch = useAppDispatch();
  useEffect(() => {
    if (deps === null) {
      return;
    }
    return watchReturn(() => {
      void check(deps);
    });
  }, [deps]);
  useEffect(() => {
    if (deps !== null && placeRequest !== null) {
      dispatch({ type: 'placeRequest', request: null });
      void answerRequest(deps, placeRequest);
    }
  }, [deps, placeRequest, dispatch]);
}

/** The question for the first account waiting, or null. */
export function usePlaceSync(otherModalOpen: boolean): JSX.Element | null {
  const state = useAppState();
  const [asks, deps] = usePlaceDeps();
  usePlaceTriggers(deps);
  const head = asks.find((ask) => accountByKey(state, ask.accountKey) !== null);
  const account = accountByKey(state, head?.accountKey ?? null);
  if (deps === null || head === undefined || account === null || otherModalOpen) {
    return null;
  }
  const answered = (): void => {
    deps.queue((queued) => queued.filter((ask) => ask.accountKey !== head.accountKey));
  };
  return (
    <PlaceAskDialog
      handle={account.handle}
      key={`${head.accountKey} ${String(head.version)}`}
      onGo={() => {
        answered();
        goToPlace(deps, head.accountKey, head.id);
      }}
      onStay={() => {
        answered();
        deps.keeper.dismiss(head.accountKey, head.version);
      }}
      post={head.post}
    />
  );
}
