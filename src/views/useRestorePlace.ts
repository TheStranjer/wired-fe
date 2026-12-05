/**
 * Taking the reader back to their place (decision 22), once per window per
 * session: after the first page, read the place, page older until it is found
 * or the page limit is met, and put it at the bottom of the window. What the
 * place is and how it is looked for is the window's to say ({@link Restore}).
 */
import { type RefObject, useEffect, useRef, useState } from 'react';

import type { ReadingPlaces } from './ReadingPlaces';
import { t } from '../i18n/translate';
import { printAction } from '../state/appState';
import type { Buffer } from '../state/buffer';
import { MAX_RESTORE_PAGES, type Step } from '../state/readingPlace';
import { bufferFor } from '../state/selectors';
import { useAppDispatch, useAppState } from '../state/StateContext';
import type { ScrollHandle } from '../ui/useScrollTracking';

/** Which window is restored, and how. */
type Restore<P> = {
  readonly places: ReadingPlaces | null;
  readonly windowId: string;
  readonly pageSize: number;
  /** Reads the place; null while the window keeps none, or cannot tell yet. */
  readonly read: (() => Promise<P>) | null;
  /** What differs once an older page has landed. */
  readonly mark: (buffer: Buffer) => unknown;
  /** The next step with the lines `buffer` now holds, after `pages` pages. */
  readonly step: (buffer: Buffer, place: P, pages: number) => Step;
};

/** The place read for a window; null until it has been. */
type Read<P> = { readonly place: P } | null;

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
    void read().then((place) => {
      setAnswer({ place });
    });
  });
  return answer;
}

/** How far the search has got: `asked` is the buffer's mark when the awaited page was asked for. */
type Progress = {
  readonly pages: number;
  readonly asked: unknown;
  readonly done: boolean;
};

/** A search that has looked at nothing yet. */
const NOT_STARTED: Progress = { pages: 0, asked: undefined, done: false };

/** Restore the window's place, calling `onDone` when finished; answers the scrollback's handle. */
export function useRestorePlace<P>(
  restore: Restore<P>,
  onDone: () => void,
): RefObject<ScrollHandle | null> {
  const { places, windowId, pageSize } = restore;
  const dispatch = useAppDispatch();
  const buffer = bufferFor(useAppState(), windowId);
  const read = useReadPlace(restore);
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
    const failed = buffer.load === 'error';
    const mark = restore.mark(buffer);
    // There is an answer to look at once the page awaited has landed, or failed.
    const answered = failed || (buffer.load === 'loaded' && mark !== progress.asked);
    if (read === null || progress.done || !answered) {
      return;
    }
    const pages = progress.pages + 1;
    const step: Step = failed ? { kind: 'stay' } : restore.step(buffer, read.place, pages);
    const older = step.kind === 'older';
    progressRef.current = { pages, asked: mark, done: !older };
    if (older) {
      dispatch({ type: 'requestOlder', windowId });
    } else {
      finish(step);
    }
  });

  return handleRef;
}
