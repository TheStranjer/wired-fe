/**
 * Taking the reader to a place (decision 22): back to their own, once per
 * window per session, after the first page; or on to one a jump names. Older
 * pages are loaded until it is found or the page limit is met, and it is put at
 * the bottom of the window (the steps are src/state/placeSearch).
 */
import { type RefObject, useEffect, useRef, useState, useSyncExternalStore } from 'react';

import type { ReadingPlaces } from './ReadingPlaces';
import { t } from '../i18n/translate';
import { printAction } from '../state/appState';
import { homeLinesOf } from '../state/homeShown';
import type { Jump } from '../state/placeScreens';
import {
  type Goal,
  isJump,
  nextMove,
  searchFor,
  startedSearch,
  type Step,
} from '../state/placeSearch';
import { MAX_RESTORE_PAGES, type PlaceTarget } from '../state/readingPlace';
import { bufferFor, capabilitiesFor } from '../state/selectors';
import { useAppDispatch, useAppState } from '../state/StateContext';
import type { ScrollHandle } from '../ui/useScrollTracking';

/** Which window is restored, and with what. */
type Job = {
  readonly places: ReadingPlaces | null;
  readonly windowId: string;
  /** The place the window keeps of its own; null for a window that keeps none. */
  readonly target: PlaceTarget | null;
  readonly pageSize: number;
};

/** The place read for a window; null until it has been. */
type Read = { readonly place: string | undefined; readonly accountKey: string } | null;

/** Read the place once the first page is in and the instance is known. */
function useReadPlace({ places, windowId, target }: Job): Read {
  const state = useAppState();
  const [read, setRead] = useState<Read>(null);
  const askedRef = useRef(false);
  const loaded = bufferFor(state, windowId).load === 'loaded';
  const known = capabilitiesFor(state, target?.accountKey ?? null) !== null;
  useEffect(() => {
    const due = loaded && known && !askedRef.current;
    if (!due || places === null || target === null || places.keeper.isRestored(windowId)) {
      return;
    }
    askedRef.current = true;
    void places.keeper.read(target).then((place) => {
      setRead({ place, accountKey: target.accountKey });
    });
  });
  return read;
}

/** Nothing to hear of where no places are kept. */
const unheard = (): (() => void) => () => undefined;

/** The jump the window has yet to make. */
function useJump({ places, windowId }: Job): Jump | null {
  return useSyncExternalStore(
    places?.screens.subscribe ?? unheard,
    () => places?.screens.jumpOf(windowId) ?? null,
  );
}

/** What ends a search: the view moved, or the line saying the place is too far back. */
function useFinish(
  { places, windowId, pageSize }: Job,
  handleRef: RefObject<ScrollHandle | null>,
): (step: Step, goal: Goal) => void {
  const dispatch = useAppDispatch();
  return (step, goal) => {
    places?.keeper.markRestored(windowId);
    if (isJump(goal)) {
      places?.screens.landed(windowId, goal);
    }
    if (step.kind === 'found') {
      handleRef.current?.scrollToEntry(step.id);
    }
    if (step.kind === 'giveUp') {
      const count = MAX_RESTORE_PAGES * pageSize;
      dispatch(printAction(windowId, 'info', t('views.reading_place.too_far', { count })));
    }
  };
}

/** Restore or jump, calling `onDone` when finished; answers the scrollback's handle. */
export function useRestorePlace(job: Job, onDone: () => void): RefObject<ScrollHandle | null> {
  const { places, windowId } = job;
  const dispatch = useAppDispatch();
  const state = useAppState();
  const read = useReadPlace(job);
  const jump = useJump(job);
  const handleRef = useRef<ScrollHandle | null>(null);
  const progressRef = useRef(startedSearch(null));
  const finish = useFinish(job, handleRef);

  useEffect(() => {
    const goal = jump ?? read;
    const restored = places?.keeper.isRestored(windowId) === true;
    const progress = searchFor(goal, progressRef.current, restored);
    if (goal === null || progress === null) {
      return;
    }
    const buffer = bufferFor(state, windowId);
    const lines = homeLinesOf(state, windowId, goal.accountKey);
    const move = nextMove({ buffer, lines }, goal, progress);
    progressRef.current = move.kind === 'wait' ? progress : move.progress;
    if (move.kind === 'catchUp') {
      dispatch({ type: 'catchUp', windowId });
    } else if (move.kind === 'older') {
      dispatch({ type: 'requestOlder', windowId });
    } else if (move.kind === 'finish') {
      finish(move.step, goal);
      onDone();
    }
  });

  return handleRef;
}
