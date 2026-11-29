/**
 * Tests for pointing a room window at one event (WFE-375): `matrixFocused`
 * records the highlighted event, merges the events `/context` returned before
 * the held timeline with a gap marked between, starts a room `/sync` has not
 * delivered from the empty room, and `roomFocus` reads the event back.
 */
import { describe, expect, it } from 'vitest';

import type { AppState } from './appState';
import { applyContext } from './matrixContext';
import { message } from './matrixTimelineFixtures';
import { appReducer } from './reducer';
import { roomFocus, roomOf } from './roomWindow';
import type { EventContext } from '../api/matrix/context';
import { ACCOUNT, ROOM_ID, ROOM_WINDOW, roomDesk, roomSync, textEvent } from '../test/roomWindow';
import type { WindowState } from '../windows/model';

/** A message `id` as `/context` lists it. */
function wired(id: string): EventContext['eventsBefore'][number] {
  return { ...message(id), room_id: ROOM_ID };
}

/** A `/context` answer: {@link before} (newest first), the event, and {@link after}. */
function contextOf(
  before: readonly string[],
  event: string | null,
  after: readonly string[] = [],
): EventContext {
  return {
    start: 'start-token',
    end: 'end-token',
    eventsBefore: before.map(wired),
    event: event === null ? null : wired(event),
    eventsAfter: after.map(wired),
    state: [],
  };
}

/** The room window of {@link state}. */
function windowOf(state: AppState): WindowState {
  const win = state.windows.windows.find((candidate) => candidate.id === ROOM_WINDOW);
  if (win === undefined) {
    throw new Error('the room window is not open');
  }
  return win;
}

/** The room of {@link state}'s window. */
function roomIn(state: AppState): NonNullable<ReturnType<typeof roomOf>> {
  const room = roomOf(state, windowOf(state));
  if (room === null) {
    throw new Error('the room is not in the state');
  }
  return room;
}

/** {@link state} after the window's room was focused on {@link eventId} with {@link context}. */
function focused(state: AppState, eventId: string, context: EventContext | null): AppState {
  return appReducer(state, {
    type: 'matrixFocused',
    accountKey: ACCOUNT.key,
    roomId: ROOM_ID,
    eventId,
    context,
  });
}

describe(applyContext, () => {
  it('places the events around the event before the held ones and pages back from their start', () => {
    const room = roomIn(
      roomDesk(roomSync({ timeline: [textEvent('$3', 'c'), textEvent('$4', 'd')] })),
    );

    const next = applyContext(room, contextOf(['$1'], '$2'));

    expect(next.timeline.events).toStrictEqual(['$1', '$2', '$3', '$4']);
    expect(next.timeline.backToken).toBe('start-token');
  });

  it('puts the events after the linked one between it and the held run, oldest first', () => {
    const room = roomIn(roomDesk(roomSync({ timeline: [textEvent('$5', 'e')] })));

    const next = applyContext(room, contextOf(['$1'], '$2', ['$3', '$4']));

    expect(next.timeline.events).toStrictEqual(['$1', '$2', '$3', '$4', '$5']);
  });

  it('marks a gap with the token that pages back from the held run', () => {
    const room = roomIn(roomDesk(roomSync({ timeline: [textEvent('$3', 'c')] })));

    expect(room.timeline.gapBefore).toBeNull();
    expect(applyContext(room, contextOf([], '$1')).timeline.gapBefore).toBe('p1');
  });

  it('keeps the gap the room already had', () => {
    const state = roomDesk(
      roomSync({ timeline: [textEvent('$1', 'a')] }),
      roomSync({ timeline: [textEvent('$9', 'z')], limited: true }),
    );
    const room = roomIn(state);

    expect(applyContext(room, contextOf([], '$0')).timeline.gapBefore).toBe(
      room.timeline.gapBefore,
    );
  });

  it('marks no gap in a room that held nothing', () => {
    const room = roomIn(roomDesk(roomSync({})));

    const next = applyContext(room, contextOf(['$1'], '$2'));

    expect(next.timeline.events).toStrictEqual(['$1', '$2']);
    expect(next.timeline.gapBefore).toBeNull();
  });

  it('merges what it brings without the event when the answer has none', () => {
    const room = roomIn(roomDesk(roomSync({})));

    expect(applyContext(room, contextOf(['$1'], null)).timeline.events).toStrictEqual(['$1']);
  });

  it('is the same room when it holds every event already', () => {
    const room = roomIn(
      roomDesk(roomSync({ timeline: [textEvent('$1', 'a'), textEvent('$2', 'b')] })),
    );

    expect(applyContext(room, contextOf(['$1'], '$2'))).toBe(room);
  });
});

describe('matrixFocused', () => {
  it('highlights the event of a room already loaded without touching its timeline', () => {
    const before = roomDesk(roomSync({ timeline: [textEvent('$1', 'a')] }));

    const after = focused(before, '$1', null);

    expect(roomFocus(after, windowOf(after))).toBe('$1');
    expect(roomIn(after).timeline).toBe(roomIn(before).timeline);
  });

  it('merges the fetched events into the room and highlights the event', () => {
    const before = roomDesk(roomSync({ timeline: [textEvent('$3', 'c')] }));

    const after = focused(before, '$2', contextOf(['$1'], '$2'));

    expect(roomFocus(after, windowOf(after))).toBe('$2');
    expect(roomIn(after).timeline.events).toStrictEqual(['$1', '$2', '$3']);
  });

  it('starts a room that has not been synced from the events fetched', () => {
    const before = roomDesk();

    expect(roomOf(before, windowOf(before))).toBeNull();

    const after = focused(before, '$2', contextOf(['$1'], '$2'));

    expect(roomIn(after).timeline.events).toStrictEqual(['$1', '$2']);
  });
});

/** A window of {@link kind} with the given account and target. */
function fake(
  kind: WindowState['ref']['kind'],
  accountKey: string | null,
  target: string | null,
): WindowState {
  const ref = { kind, accountKey, target };
  return { id: 'w', ref, title: 'w', unread: 0, highlight: false, display: {} };
}

describe(roomFocus, () => {
  it('is null for a room nothing pointed at', () => {
    const state = roomDesk(roomSync({}));

    expect(roomFocus(state, windowOf(state))).toBeNull();
  });

  it('is null for a window that is not a room, or has no account or target', () => {
    const state = focused(roomDesk(roomSync({})), '$1', null);

    expect(roomFocus(state, fake('dm', ACCOUNT.key, ROOM_ID))).toBeNull();
    expect(roomFocus(state, fake('room', null, ROOM_ID))).toBeNull();
    expect(roomFocus(state, fake('room', ACCOUNT.key, null))).toBeNull();
  });
});
