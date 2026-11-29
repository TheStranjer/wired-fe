/**
 * Tests for labelling lines the buffer does not hold (WFE-385): ids get labels
 * in the order given, an id keeps its label, and a buffer that had them all
 * comes back as it was; the window action reaches only the window it names.
 */
import { describe, expect, it } from 'vitest';

import { EMPTY_BUFFER } from './buffer';
import { labelIds } from './bufferLabels';
import { matrixActionReducer } from './matrixActions';
import { ROOM_WINDOW, roomDesk } from '../test/roomWindow';
import { idForLabel, labelForId } from '../windows/labels';

describe(labelIds, () => {
  it('names the ids in the order given', () => {
    const labelled = labelIds(EMPTY_BUFFER, ['$a', '$b']);

    expect(labelForId(labelled.labels, '$a')).toBe('a0');
    expect(idForLabel(labelled.labels, 'a1')).toBe('$b');
  });

  it('keeps the label an id has and gives the next one to a new id', () => {
    const once = labelIds(EMPTY_BUFFER, ['$a']);
    const twice = labelIds(once, ['$b', '$a']);

    expect(labelForId(twice.labels, '$a')).toBe('a0');
    expect(labelForId(twice.labels, '$b')).toBe('a1');
  });

  it('returns the very same buffer when every id already has a label, or there are none', () => {
    const once = labelIds(EMPTY_BUFFER, ['$a']);

    expect(labelIds(once, ['$a'])).toBe(once);
    expect(labelIds(once, [])).toBe(once);
  });
});

describe('the matrixLabels action', () => {
  it('labels the buffer of the window it names', () => {
    const state = roomDesk();

    const next = matrixActionReducer(state, {
      type: 'matrixLabels',
      windowId: ROOM_WINDOW,
      ids: ['$a'],
    });

    expect(next.buffers.get(ROOM_WINDOW)?.labels.byId.get('$a')).toBe('a0');
  });

  it('leaves the state alone for a window that is not open, or for ids already labelled', () => {
    const state = roomDesk();
    const labelled = matrixActionReducer(state, {
      type: 'matrixLabels',
      windowId: ROOM_WINDOW,
      ids: ['$a'],
    });

    expect(
      matrixActionReducer(state, { type: 'matrixLabels', windowId: 'gone', ids: ['$a'] }),
    ).toBe(state);
    expect(
      matrixActionReducer(labelled, { type: 'matrixLabels', windowId: ROOM_WINDOW, ids: ['$a'] }),
    ).toBe(labelled);
  });
});
