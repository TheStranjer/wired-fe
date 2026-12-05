/** Whether a scrolled view is at its bottom, which is when a scrollback follows. */

/** How close to the bottom still counts as being there, in pixels. */
const DEFAULT_BOTTOM_THRESHOLD = 4;

/** True when the view is within `threshold` pixels of the bottom. */
export function isAtBottom(
  metrics: {
    readonly scrollTop: number;
    readonly clientHeight: number;
    readonly scrollHeight: number;
  },
  threshold = DEFAULT_BOTTOM_THRESHOLD,
): boolean {
  return metrics.scrollHeight - metrics.scrollTop - metrics.clientHeight <= threshold;
}
