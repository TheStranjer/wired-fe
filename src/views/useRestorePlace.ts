/**
 * Taking the reader back to their place (decision 22), once per window per
 * session: after the first page, read the place, page older until it is found
 * or the page limit is met, and put it at the bottom of the window.
 */
import { type RefObject, useEffect, useRef, useState } from 'react';

import type { ReadingPlaces } from './ReadingPlaces';
import type { PageCursor } from '../api/pagination';
import { t } from '../i18n/translate';
import { printAction } from '../state/appState';
import type { Buffer } from '../state/buffer';
import {
  entryIdsOf,
  MAX_RESTORE_PAGES,
  type PlaceTarget,
  restoreStep,
  type RestoreStep,
} from '../state/readingPlace';
import { bufferFor, capabilitiesFor } from '../state/selectors';
import { useAppDispatch, useAppState } from '../state/StateContext';
import type { ScrollHandle } from '../ui/useScrollTracking';

/** Which window is restored, and with what. */
type Job = {
  readonly places: ReadingPlaces | null;
  readonly windowId: string;
  readonly target: PlaceTarget | null;
  readonly pageSize: number;
};

/** The place read for a window; null until it has been. */
type Read = { readonly place: string | undefined } | null;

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
      setRead({ place });
    });
  });
  return read;
}

/** How the restore ends or goes on: `stay` leaves the view where it is, silently. */
type Step = RestoreStep | { readonly kind: 'stay' };

/** The next step with the lines {@link buffer} now holds, after `pages` pages. */
function stepFor(buffer: Buffer, place: string | undefined, pages: number): Step {
  if (place === undefined || buffer.load === 'error') {
    return { kind: 'stay' };
  }
  const ids = entryIdsOf(buffer.lines);
  const exhausted = buffer.exhausted || buffer.olderCursor === null;
  const step = restoreStep({ ids, place, pages, exhausted });
  return step.kind === 'giveUp' && ids.length === 0 ? { kind: 'stay' } : step;
}

/** How far the search has got: `asked` is the cursor of the page awaited. */
type Progress = {
  readonly pages: number;
  readonly asked: PageCursor | null | undefined;
  readonly done: boolean;
};

/** A search that has looked at nothing yet. */
const NOT_STARTED: Progress = { pages: 0, asked: undefined, done: false };

/** Whether there is an answer to look at: the page awaited has landed, or failed. */
function answered(buffer: Buffer, progress: Progress): boolean {
  if (buffer.load === 'error') {
    return true;
  }
  return buffer.load === 'loaded' && buffer.olderCursor !== progress.asked;
}

/** Restore the window's place, calling `onDone` when finished; answers the scrollback's handle. */
export function useRestorePlace(job: Job, onDone: () => void): RefObject<ScrollHandle | null> {
  const { places, windowId, pageSize } = job;
  const dispatch = useAppDispatch();
  const buffer = bufferFor(useAppState(), windowId);
  const read = useReadPlace(job);
  const handleRef = useRef<ScrollHandle | null>(null);
  const progressRef = useRef(NOT_STARTED);

  const finish = (step: Step): void => {
    places?.keeper.markRestored(windowId);
    if (step.kind === 'found') {
      handleRef.current?.scrollToEntry(step.id);
    }
    if (step.kind === 'giveUp') {
      const count = MAX_RESTORE_PAGES * pageSize;
      dispatch(printAction(windowId, 'info', t('views.reading_place.too_far', { count })));
    }
    onDone();
  };

  useEffect(() => {
    const progress = progressRef.current;
    if (read === null || progress.done || !answered(buffer, progress)) {
      return;
    }
    const pages = progress.pages + 1;
    const step = stepFor(buffer, read.place, pages);
    const older = step.kind === 'older';
    progressRef.current = { pages, asked: buffer.olderCursor, done: !older };
    if (older) {
      dispatch({ type: 'requestOlder', windowId });
    } else {
      finish(step);
    }
  });

  return handleRef;
}
