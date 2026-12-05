/**
 * The reading place of one window (decision 22): saved as the reader reads
 * (./useSavePlace), restored when it first loads and jumped to on request
 * (./useRestorePlace), and its bottom entry told to whoever checks the place.
 * A feed keeps no place of its own but can be asked and jumped. The window
 * hands the answer to its scrollback.
 */
import { useEffect } from 'react';

import { useReadingPlaces } from './ReadingPlaces';
import { useRestorePlace } from './useRestorePlace';
import { useSavePlace } from './useSavePlace';
import { placeTargetOf } from '../state/readingPlace';
import { useAppState } from '../state/StateContext';
import type { ScrollTracking } from '../ui/useScrollTracking';

/** The scrollback tracking of window `windowId`; undefined where no places are kept. */
export function useReadingPlace(windowId: string, pageSize: number): ScrollTracking | undefined {
  const places = useReadingPlaces();
  const target = placeTargetOf(useAppState(), windowId);
  const saving = useSavePlace(places, windowId, target);
  const handleRef = useRestorePlace({ places, windowId, target, pageSize }, saving.settle);
  useEffect(() => places?.screens.mount(windowId, handleRef), [places, windowId, handleRef]);
  return places === null
    ? undefined
    : { handle: handleRef, view: places.view, onSeen: saving.onSeen };
}
