/**
 * Where the reader is typing, for the typing notifications (WFE-376): the room
 * of the focused window when it is a `room` window, the command line holds
 * text that is a message, and `matrixSendTyping` is on. A line that starts with
 * a single `/` is a command, not a message, and says nothing to anyone;
 * `//text` posts a literal leading slash and counts as a message.
 */

import type { TypingTarget } from '../matrix/typingNotifier';
import type { AppState } from '../state/appState';
import { activeWindow } from '../windows/model';

/** Whether {@link text} is a message being written: not blank, and not a command. */
export function isMessageDraft(text: string): boolean {
  return text.trim() !== '' && (!text.startsWith('/') || text.startsWith('//'));
}

/** The room the reader types in with {@link text} on the command line, or null when they type in none. */
export function typingTarget(state: AppState, text: string): TypingTarget | null {
  const { ref } = activeWindow(state.windows);
  if (!state.settings.matrixSendTyping || !isMessageDraft(text)) {
    return null;
  }
  return ref.kind === 'room' && ref.accountKey !== null && ref.target !== null
    ? { accountKey: ref.accountKey, roomId: ref.target }
    : null;
}
