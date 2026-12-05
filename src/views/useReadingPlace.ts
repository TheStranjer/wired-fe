/**
 * The reading place of one home or notifications window (decision 22): saved as
 * the reader reads (./useSavePlace) and restored when it first loads
 * (./useRestorePlace). The window hands the answer to its scrollback.
 */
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
  return places === null
    ? undefined
    : { handle: handleRef, view: places.view, onSeen: saving.onSeen };
}
