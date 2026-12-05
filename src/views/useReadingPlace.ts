/**
 * The reading place of one home or notifications window (decision 22): saved as
 * the reader reads (./useSavePlace), restored when it first loads and jumped to
 * on request (./useRestorePlace). The window hands the answer to its
 * scrollback. A feed has its own (src/features/feed/useFeedReadingPlace).
 */
import { useReadingPlaces } from './ReadingPlaces';
import { useRestorePlace } from './useRestorePlace';
import { useSavePlace } from './useSavePlace';
import { homeLinesOf } from '../state/homeShown';
import { entriesLook } from '../state/placeSearch';
import { placeTargetOf } from '../state/readingPlace';
import { bufferFor, capabilitiesFor } from '../state/selectors';
import { useAppState } from '../state/StateContext';
import type { ScrollTracking } from '../ui/useScrollTracking';

/** The scrollback tracking of window `windowId`; undefined where no places are kept. */
export function useReadingPlace(windowId: string, pageSize: number): ScrollTracking | undefined {
  const places = useReadingPlaces();
  const state = useAppState();
  const target = placeTargetOf(state, windowId);
  const kept = places === null || target === null ? null : { keeper: places.keeper, target };
  const saving = useSavePlace(
    places,
    windowId,
    kept === null
      ? null
      : (visible) => {
          const id = visible.at(-1);
          if (id !== undefined) {
            kept.keeper.advance(kept.target, id);
          }
        },
  );
  const known = capabilitiesFor(state, target?.accountKey ?? null) !== null;
  const handleRef = useRestorePlace(
    {
      places,
      windowId,
      pageSize,
      read:
        kept !== null && known
          ? async () => ({
              place: await kept.keeper.read(kept.target),
              accountKey: kept.target.accountKey,
            })
          : null,
      look: (now, { place, accountKey }) =>
        entriesLook(bufferFor(now, windowId), homeLinesOf(now, windowId, accountKey), place),
    },
    saving.settle,
  );
  return places === null
    ? undefined
    : { handle: handleRef, view: places.view, onSeen: saving.onSeen };
}
