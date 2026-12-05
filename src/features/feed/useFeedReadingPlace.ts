/**
 * The reading place of a feed window (decision 22): what the reader sees moves
 * the places of the accounts whose `home` or `notifications` the feed reads,
 * and the feed's own place; the first load goes back to the oldest of them. A
 * jump to a home the feed merges is made by the same restore.
 */
import { FEED_PAGE_SIZE } from './feedLoad';
import {
  feedRestoreStep,
  feedTargets,
  seenPlaces,
  type Wanted,
  wantedFeed,
  wantedSource,
} from '../../state/feedReadingPlace';
import { feedById } from '../../state/feeds';
import type { PlaceTarget } from '../../state/readingPlace';
import { bufferFor, capabilitiesFor, displayFor } from '../../state/selectors';
import { useAppState } from '../../state/StateContext';
import type { ScrollTracking } from '../../ui/useScrollTracking';
import { type ReadingPlaces, useReadingPlaces } from '../../views/ReadingPlaces';
import { useRestorePlace } from '../../views/useRestorePlace';
import { useSavePlace } from '../../views/useSavePlace';

/** The feed one window shows, with what keeps its places. */
type Kept = {
  readonly places: ReadingPlaces;
  readonly windowId: string;
  readonly feedId: string;
  readonly targets: readonly PlaceTarget[];
};

/** Move forward every place the entries `visible` (their marks) reach. */
function save({ places, windowId, feedId, targets }: Kept, visible: readonly string[]): void {
  const seen = seenPlaces(bufferFor(places.getState(), windowId), targets, visible);
  for (const { target, id } of seen.sources) {
    places.keeper.advance(target, id);
  }
  if (seen.feed !== null) {
    places.keeper.advanceFeed(feedId, seen.feed);
  }
}

/** Every place the feed has: its accounts', then its own. */
async function readPlaces({ places, feedId, targets }: Kept): Promise<readonly Wanted[]> {
  const accounts = await Promise.all(
    targets.map(async (target) => {
      const id = await places.keeper.read(target);
      return id === undefined ? null : wantedSource(target, id);
    }),
  );
  const own = places.keeper.readFeed(feedId);
  const all = [...accounts, own === undefined ? null : wantedFeed(own)];
  return all.filter((wanted) => wanted !== null);
}

/** What keeps the places of the window's feed; null without places or a saved feed. */
function useKept(windowId: string): Kept | null {
  const places = useReadingPlaces();
  const state = useAppState();
  const feedId = state.windows.windows.find((win) => win.id === windowId)?.ref.target ?? '';
  const spec = feedById(state.settings.feeds, feedId);
  if (places === null || spec === undefined) {
    return null;
  }
  return { places, windowId, feedId, targets: feedTargets(state, spec.sources) };
}

/** The scrollback tracking of feed window `windowId`; undefined where no places are kept. */
export function useFeedReadingPlace(windowId: string): ScrollTracking | undefined {
  const places = useReadingPlaces();
  const state = useAppState();
  const kept = useKept(windowId);
  const saving = useSavePlace(
    places,
    windowId,
    kept === null
      ? null
      : (visible) => {
          save(kept, visible);
        },
  );
  // Which server keeps a marker is known only once its instance has been detected.
  const known = kept?.targets.every((one) => capabilitiesFor(state, one.accountKey) !== null);
  const cards = displayFor(state, windowId).density === 'cards';
  const handleRef = useRestorePlace<readonly Wanted[]>(
    {
      places,
      windowId,
      pageSize: FEED_PAGE_SIZE,
      read: kept !== null && known === true ? async () => await readPlaces(kept) : null,
      look: (now, wanted) => {
        const buffer = bufferFor(now, windowId);
        return {
          buffer,
          // A page moves a source's cursor; a streamed item does not.
          mark: JSON.stringify(buffer.feed?.cursors),
          newer: false,
          step: (pages) => feedRestoreStep(buffer, wanted, { pages, cards }),
        };
      },
    },
    saving.settle,
  );
  return places === null
    ? undefined
    : { handle: handleRef, view: places.view, onSeen: saving.onSeen };
}
