/**
 * Whether a window draws IRC lines (decision 15), which its composer controls
 * follow: text glyphs there, pixel glyphs in cards (decision 20).
 */
import { displayFor } from '../state/selectors';
import { useAppState } from '../state/StateContext';

/** True when window {@link windowId} draws lines. */
export function useLinesDensity(windowId: string): boolean {
  return displayFor(useAppState(), windowId).density === 'lines';
}
