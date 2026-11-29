/**
 * The Matrix members of the focused room window as handle completion words
 * (WFE-373): a user id is already written `@user:server`, so `/kick @al<Tab>`
 * completes from whoever the room has a membership event for, each described
 * by its display name.
 */

import type { NamedWord } from './seenWords';
import type { AppState } from '../state/appState';
import { roomOf } from '../state/roomWindow';
import { activeWindow } from '../windows/model';

/** Every user the focused window's room knows, when that window is a room window with a synced room. */
export function roomMemberWords(state: AppState): readonly NamedWord[] {
  const room = roomOf(state, activeWindow(state.windows));
  return [...(room?.members.byUserId ?? [])].map(([userId, member]) => ({
    word: userId,
    name: member.displayName ?? '',
  }));
}
