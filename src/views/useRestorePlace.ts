/**
 * Taking the reader to a place (decision 22): back to their own, once per
 * window per session, after the first page; or on to one a jump names. Older
 * pages are loaded until it is found or the page limit is met, and it is put at
 * the bottom of the window (the steps are src/state/placeSearch). What a
 * window's own place is and how it is looked for is the window's to say
 * ({@link Restore}). The window's scrollback is registered here too, so it can
 * be asked what it shows and jumped.
 */
import { type RefObject, useEffect, useRef, useState, useSyncExternalStore } from 'react';

import type { ReadingPlaces } from './ReadingPlaces';
import { t } from '../i18n/translate';
import { type AppState, printAction } from '../state/appState';
import { homeLinesOf, homeMarkOf } from '../state/homeShown';
import type { Jump } from '../state/placeScreens';
import {
  entriesLook,
  type Goal,
  isJump,
  type Look,
  nextMove,
  searchFor,
  startedSearch,
} from '../state/placeSearch';
import { MAX_RESTORE_PAGES, type Step } from '../state/readingPlace';
import { bufferFor } from '../state/selectors';
import { useAppDispatch, useAppState } from '../state/StateContext';
import type { ScrollHandle } from '../ui/useScrollTracking';

/** Which window is restored, and how. */
type Restore<P> = {
  readonly places: ReadingPlaces | null;
  readonly windowId: string;
  readonly pageSize: number;
  /** Reads the window's own place; null while it keeps none, or cannot tell yet. */
  readonly read: (() => Promise<P>) | null;
  /** What there is to look through for the place read. */
  readonly look: (state: AppState, place: P) => Look;
};

/** The place read for a window; null until it has been. */
type Read<P> = { readonly own: P } | null;

/** Read the place once the first page is in and the window can tell how. */
function useReadPlace<P>({ places, windowId, read }: Restore<P>): Read<P> {
  const state = useAppState();
  const [answer, setAnswer] = useState<Read<P>>(null);
  const askedRef = useRef(false);
  const loaded = bufferFor(state, windowId).load === 'loaded';
  useEffect(() => {
    const due = loaded && !askedRef.current;
    if (!due || places === null || read === null || places.keeper.isRestored(windowId)) {
      return;
    }
    askedRef.current = true;
    void read().then((own) => {
      setAnswer({ own });
    });
  });
  return answer;
}

/** Nothing to hear of where no places are kept. */
const unheard = (): (() => void) => () => undefined;

/** The jump the window has yet to make. */
function useJump({ places, windowId }: Pick<Restore<never>, 'places' | 'windowId'>): Jump | null {
  return useSyncExternalStore(
    places?.screens.subscribe ?? unheard,
    () => places?.screens.jumpOf(windowId) ?? null,
  );
}

/** What there is to look through for `goal`: a jump goes by the entries of its account. */
function lookFor<P>({ windowId, look }: Restore<P>, state: AppState, goal: Goal<P>): Look {
  if (!isJump(goal)) {
    return look(state, goal.own);
  }
  const lines = homeLinesOf(state, windowId, goal.accountKey);
  return entriesLook(bufferFor(state, windowId), lines, goal.place);
}

/** What ends a search: the view moved, or the line saying the place is too far back. */
function useFinish(
  { places, windowId, pageSize }: Pick<Restore<never>, 'places' | 'windowId' | 'pageSize'>,
  handleRef: RefObject<ScrollHandle | null>,
): (step: Step, goal: Goal) => void {
  const dispatch = useAppDispatch();
  const state = useAppState();
  return (step, goal) => {
    places?.keeper.markRestored(windowId);
    if (isJump(goal)) {
      places?.screens.landed(windowId, goal);
    }
    if (step.kind === 'found') {
      // A jump finds an entry id; the window's own search already answers a mark.
      const mark = isJump(goal)
        ? homeMarkOf(state, windowId, { accountKey: goal.accountKey, id: step.id })
        : step.id;
      handleRef.current?.scrollToEntry(mark);
    }
    if (step.kind === 'giveUp') {
      const count = MAX_RESTORE_PAGES * pageSize;
      dispatch(printAction(windowId, 'info', t('views.reading_place.too_far', { count })));
    }
  };
}

/** Restore or jump, calling `onDone` when finished; answers the scrollback's handle. */
export function useRestorePlace<P>(
  restore: Restore<P>,
  onDone: () => void,
): RefObject<ScrollHandle | null> {
  const { places, windowId } = restore;
  const dispatch = useAppDispatch();
  const state = useAppState();
  const read = useReadPlace(restore);
  const jump = useJump(restore);
  const handleRef = useRef<ScrollHandle | null>(null);
  const progressRef = useRef(startedSearch(null));
  const finish = useFinish(restore, handleRef);
  useEffect(() => places?.screens.mount(windowId, handleRef), [places, windowId]);

  useEffect(() => {
    const goal = jump ?? read;
    const restored = places?.keeper.isRestored(windowId) === true;
    const progress = searchFor(goal, progressRef.current, restored);
    if (goal === null || progress === null) {
      return;
    }
    const move = nextMove(lookFor(restore, state, goal), goal, progress);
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
