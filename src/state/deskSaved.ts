/**
 * What the saved desk leaves out (decision 17): window kinds that live in
 * memory only, and the in-memory parts of a desktop. Pure.
 */
import { withHistory } from '../windows/desktopPanes';
import type { Desktop } from '../windows/desktopPanes';
import type { WindowKind } from '../windows/model';

/** The kinds left out of the saved desk: a room's member list is rebuilt from the room (WFE-379), a verification's session lives in memory only (WFE-399), a Matrix account screen answers one link (WFE-356), and the recovery key a setup shows once lives in memory only (WFE-392), and so does the verify-this-device offer, which the account's cross-signing state decides afresh (WFE-396). */
export const UNSAVED_KINDS: readonly WindowKind[] = [
  'roomMembers',
  'verification',
  'matrixAccount',
  'recovery',
  'verifyDevice',
];

/** The desktops as saved: tree, floats and focus, without the focus history, which lives in memory only (WFE-410); the very array when none has one. */
export function savedDesktops(desktops: readonly Desktop[]): readonly Desktop[] {
  if (desktops.every((desktop) => desktop.focusHistory === undefined)) {
    return desktops;
  }
  return desktops.map((desktop) => withHistory(desktop, []));
}
