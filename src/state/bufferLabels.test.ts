/** Tests the labels a room window gives its message events: in order, kept, and the same buffer when nothing is new. */
import { describe, expect, it } from 'vitest';

import { type AppState, coreReducer, initialAppState } from './appState';
import { EMPTY_BUFFER } from './buffer';
import { bufferReducer } from './bufferActions';
import { labelEvents } from './bufferLabels';
import { idForLabel } from '../windows/labels';
import { windowId } from '../windows/model';
import type { WindowRef } from '../windows/model';

const ROOM: WindowRef = { kind: 'room', accountKey: 'https://wired.example#1', target: '!r:x' };
const ROOM_ID = windowId(ROOM);

/** The app state with the room window open. */
function opened(): AppState {
  return coreReducer(initialAppState(), {
    type: 'windows',
    action: { type: 'open', ref: ROOM, title: 'room' },
  });
}

describe(labelEvents, () => {
  it('labels ids in the order offered and keeps a label it gave', () => {
    const first = labelEvents(EMPTY_BUFFER, ['$a', '$b']);
    const second = labelEvents(first, ['$c', '$a']);

    expect(idForLabel(second.labels, 'a0')).toBe('$a');
    expect(idForLabel(second.labels, 'a1')).toBe('$b');
    expect(idForLabel(second.labels, 'a2')).toBe('$c');
  });

  it('returns the very same buffer when every id has a label', () => {
    const labelled = labelEvents(EMPTY_BUFFER, ['$a']);

    expect(labelEvents(labelled, ['$a'])).toBe(labelled);
  });
});

describe('the labelEvents action', () => {
  it('labels the events in the window it names', () => {
    const state = bufferReducer(opened(), { type: 'labelEvents', windowId: ROOM_ID, ids: ['$a'] });

    expect(state.buffers.get(ROOM_ID)?.labels.byLabel.get('a0')).toBe('$a');
  });
});
