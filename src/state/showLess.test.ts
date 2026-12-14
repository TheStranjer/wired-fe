/**
 * Tests for the showLess reducer: the post leaves every `connected` window and
 * no other, and the very same state comes back when none of them shows it.
 */
import { describe, expect, it } from 'vitest';

import { appReducer } from './reducer';
import { showLessReducer } from './showLess';
import {
  BOB_CONNECTED_ID,
  connectedDesk,
  HOME_ID,
  LAIN_CONNECTED_ID,
  lineKeys,
} from '../test/connectedDesk';
import { status } from '../test/fixtures';

describe(showLessReducer, () => {
  it('takes the post off every connected window and leaves home alone', () => {
    const desk = connectedDesk([status('8'), status('7')]);

    const state = appReducer(desk, { type: 'showLess', statusId: '7' });

    expect(lineKeys(state, LAIN_CONNECTED_ID)).toStrictEqual(['post:8']);
    expect(lineKeys(state, BOB_CONNECTED_ID)).toStrictEqual(['post:8']);
    expect(lineKeys(state, HOME_ID)).toStrictEqual(['post:7', 'post:8']);
  });

  it('gives the same state back when no connected window shows the post', () => {
    const desk = connectedDesk([status('7')]);
    const without = showLessReducer(desk, { type: 'showLess', statusId: '7' });

    const again = showLessReducer(without, { type: 'showLess', statusId: '7' });

    expect(lineKeys(without, HOME_ID)).toStrictEqual(['post:7']);
    expect(again).toBe(without);
  });
});
