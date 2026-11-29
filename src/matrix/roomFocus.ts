/**
 * Which Matrix room the reader is looking at (WFE-381): the room whose window
 * is focused and scrolled to the bottom, whose new messages they are reading as
 * they come and so need no notification. A room window reports itself with
 * {@link setRoomFocus} when its focus or scroll position changes and clears it
 * with null; the mention step asks {@link isRoomFocused}. One value for the whole
 * tab, as only one window has focus.
 */

/** A room window that has focus. */
type RoomFocus = {
  /** The key of the account whose room it is. */
  readonly accountKey: string;
  readonly roomId: string;
  /** The window is scrolled to its newest line, so a new message is on screen. */
  readonly atBottom: boolean;
};

/** The focused room window, or null when none has focus. */
let current: RoomFocus | null = null;

/** Records the focused room window, or null once none is. */
export function setRoomFocus(focus: RoomFocus | null): void {
  current = focus;
}

/** Whether {@link roomId} of {@link accountKey} is focused and scrolled to the bottom. */
export function isRoomFocused(accountKey: string, roomId: string): boolean {
  return (
    current !== null &&
    current.atBottom &&
    current.accountKey === accountKey &&
    current.roomId === roomId
  );
}
