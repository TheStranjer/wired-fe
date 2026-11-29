/**
 * Tests for the `room` window kind (WFE-367): it registers under its kind
 * with the topic line (topic text, lock mark when encrypted), and plain text
 * posted into it prints a translated "sending is not available yet" info
 * line into the window and sends nothing.
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { windowKind } from './windowKind';
import type { AppState } from '../../state/appState';
import { appReducer } from '../../state/reducer';
import { AppStateProvider } from '../../state/StateContext';
import { installFakeLocale } from '../../test/i18n';
import { ROOM_WINDOW, roomDesk, roomSync, stateEvent } from '../../test/roomWindow';
import type { WindowState } from '../../windows/model';

/** The room window of {@link state}. */
function roomWindowOf(state: AppState): WindowState {
  const win = state.windows.windows.find((candidate) => candidate.id === ROOM_WINDOW);
  if (win === undefined) {
    throw new Error('no room window');
  }
  return win;
}

describe('the room window kind', () => {
  it('is the room kind', () => {
    expect(windowKind.kind).toBe('room');
  });

  it('words the topic line with the topic and the lock mark of an encrypted room', () => {
    const state = roomDesk(
      roomSync({
        state: [
          stateEvent('$t', 'm.room.topic', { topic: 'serial' }),
          stateEvent('$e', 'm.room.encryption', { algorithm: 'm.megolm.v1.aes-sha2' }),
        ],
      }),
    );

    expect(windowKind.topic(roomWindowOf(state), state)).toBe('🔒 serial');
  });

  it('has an empty topic line before the room is synced', () => {
    const state = roomDesk();

    expect(windowKind.topic(roomWindowOf(state), state)).toBe('');
  });

  it('prints an info line saying sending is not available yet, and posts nothing', async () => {
    let state = roomDesk(roomSync({}));
    const result = await windowKind.onPost?.({ text: 'hello' }, roomWindowOf(state), {
      state,
      dispatch: (action) => {
        state = appReducer(state, action);
      },
      now: () => new Date(0),
    });

    const Body = windowKind.Component;
    render(
      <AppStateProvider initial={state}>
        <Body windowId={ROOM_WINDOW} />
      </AppStateProvider>,
    );

    expect(result).toBeNull();
    expect(screen.getByRole('log')).toHaveTextContent('Sending is not available yet');
  });

  it('words the info line from the catalog', async () => {
    installFakeLocale({ features: { room: { sending_unavailable: 'XX not yet' } } });
    let state = roomDesk(roomSync({}));
    await windowKind.onPost?.({ text: 'hello' }, roomWindowOf(state), {
      state,
      dispatch: (action) => {
        state = appReducer(state, action);
      },
      now: () => new Date(0),
    });

    expect(state.buffers.get(ROOM_WINDOW)?.lines).toMatchObject([{ text: 'XX not yet' }]);
  });
});
