/**
 * The labelled room desk of the Matrix message command tests (WFE-385): the
 * room window of src/test/roomWindow with every message of the `/sync` already
 * named by the label book, in order (`a0`, `a1`, ...), as the window does when
 * it shows them, and a command context focused on it with the posts it makes
 * recorded.
 */
import { type Mock, vi } from 'vitest';

import { fakeCommandContext } from './commandContext';
import { ROOM_WINDOW, type RoomSync, roomDesk, roomSync } from './roomWindow';
import type { CommandContext, PostAnswer } from '../commands/types';
import type { AppState } from '../state/appState';
import type { Draft } from '../state/draft';
import { appReducer } from '../state/reducer';

/** What a command made of a room's labelled messages: the context and what it did. */
type LabelledRoom = {
  readonly context: CommandContext;
  readonly post: Mock<(draft: Draft) => Promise<PostAnswer>>;
  readonly setInput: ReturnType<typeof vi.fn>;
  readonly print: ReturnType<typeof vi.fn>;
};

/** The desk of {@link sync}'s room with each of its messages labelled in order. */
export function labelledDesk(sync: Partial<RoomSync>): AppState {
  const parts = roomSync(sync);
  const ids = parts.timeline
    .filter((event) => event['type'] === 'm.room.message')
    .map((event) => String(event['event_id']));
  return appReducer(roomDesk(parts), { type: 'matrixLabels', windowId: ROOM_WINDOW, ids });
}

/** A command context focused on {@link state}; a post answers {@link answer}, which is sent when null. */
export function contextFor(state: AppState, answer: PostAnswer = null): LabelledRoom {
  const post = vi.fn<(draft: Draft) => Promise<PostAnswer>>(
    async () => await Promise.resolve(answer),
  );
  const setInput = vi.fn();
  const print = vi.fn();
  const context = fakeCommandContext({ state, windows: state.windows, post, setInput, print });
  return { context, post, setInput, print };
}
