/**
 * Tests for the first line of a room that continues an older one (WFE-412):
 * when the create event names a predecessor the account is in, a dim line
 * with a button opens that room; with no predecessor, or one the account is
 * not in, there is no line.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import type { JSX } from 'react';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { RoomWindow } from './RoomWindow';
import { SyncResponseSchema } from '../../api/schemas/matrix/sync';
import type { AppState } from '../../state/appState';
import { appReducer } from '../../state/reducer';
import { AppStateProvider, useAppState } from '../../state/StateContext';
import { ACCOUNT, ROOM_WINDOW, roomDesk, roomSync, stateEvent } from '../../test/roomWindow';
import { windowId } from '../../windows/model';

const OLD = '!old:wired.example';
const OLDER = { name: 'Open the older room' };

/** Shows which window has the focus. */
function Focus(): JSX.Element {
  return <output aria-label="focus">{useAppState().windows.activeId}</output>;
}

/** The desk of a room created as the continuation of {@link predecessor}, which the account has joined when {@link joinedOld}. */
function continuedDesk(predecessor: unknown, joinedOld: boolean): AppState {
  const create = stateEvent('$c', 'm.room.create', { predecessor });
  const desk = roomDesk(roomSync({ timeline: [create] }));
  if (!joinedOld) {
    return desk;
  }
  const response = v.parse(SyncResponseSchema, {
    next_batch: 's2',
    rooms: { join: { [OLD]: {} } },
  });
  return appReducer(desk, { type: 'matrixSynced', accountKey: ACCOUNT.key, response });
}

/** Renders the room window of {@link state}. */
function show(state: AppState): void {
  render(
    <AppStateProvider initial={state}>
      <Focus />
      <RoomWindow windowId={ROOM_WINDOW} />
    </AppStateProvider>,
  );
}

describe('the line of a room that continues an older one', () => {
  it('says so, with a button that opens the older room', () => {
    show(continuedDesk({ room_id: OLD, event_id: '$last' }, true));

    expect(screen.getByText('Continued from an older room')).toBeVisible();

    fireEvent.click(screen.getByRole('button', OLDER));

    expect(screen.getByLabelText('focus')).toHaveTextContent(
      windowId({ kind: 'room', accountKey: ACCOUNT.key, target: OLD }),
    );
  });

  it('is not there when the account was not in the older room', () => {
    show(continuedDesk({ room_id: OLD }, false));

    expect(screen.queryByText('Continued from an older room')).toBeNull();
  });

  it('is not there when the create event names no predecessor', () => {
    show(continuedDesk(undefined, true));

    expect(screen.queryByRole('button', OLDER)).toBeNull();
  });

  it('is not there before /sync delivers the room', () => {
    const desk = roomDesk();
    show(desk);

    expect(screen.queryByRole('button', OLDER)).toBeNull();
  });
});
