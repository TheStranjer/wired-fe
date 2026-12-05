/**
 * The reading place of one home or notifications window (decision 22): saved as
 * the reader reads (./useSavePlace) and restored when it first loads
 * (./useRestorePlace). The window hands the answer to its scrollback.
 */
import { useReadingPlaces } from './ReadingPlaces';
import { useRestorePlace } from './useRestorePlace';
import { useSavePlace } from './useSavePlace';
import type { Buffer } from '../state/buffer';
import { entryIdsOf, placeTargetOf, restoreStep, type Step } from '../state/readingPlace';
import { capabilitiesFor } from '../state/selectors';
import { useAppState } from '../state/StateContext';
import type { ScrollTracking } from '../ui/useScrollTracking';

/** The next step towards `place` with the lines {@link buffer} now holds. */
function stepFor(buffer: Buffer, place: string | undefined, pages: number): Step {
  if (place === undefined) {
    return { kind: 'stay' };
  }
  const ids = entryIdsOf(buffer.lines);
  const exhausted = buffer.exhausted || buffer.olderCursor === null;
  const step = restoreStep({ ids, place, pages, exhausted });
  return step.kind === 'giveUp' && ids.length === 0 ? { kind: 'stay' } : step;
}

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
      read: kept !== null && known ? async () => await kept.keeper.read(kept.target) : null,
      mark: (buffer) => buffer.olderCursor,
      step: stepFor,
    },
    saving.settle,
  );
  return places === null
    ? undefined
    : { handle: handleRef, view: places.view, onSeen: saving.onSeen };
}
