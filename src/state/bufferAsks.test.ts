/**
 * Tests for the asks kept on a buffer: older history and catching up
 * (decision 21), through the application's reducer for the latter.
 */
import { describe, expect, it } from 'vitest';

import { initialAppState } from './appState';
import { appendSystem, type Buffer, EMPTY_BUFFER } from './buffer';
import { askForOlder, askToCatchUp, catchUpsOf } from './bufferAsks';
import { addStatuses } from './bufferPosts';
import { appReducer } from './reducer';
import { bufferFor } from './selectors';
import { status, TEST_DATE } from '../test/fixtures';
import { STATUS_WINDOW_ID } from '../windows/model';

/** A loaded buffer holding one post. */
const LOADED: Buffer = { ...addStatuses(EMPTY_BUFFER, [status('1')], 'newer'), load: 'loaded' };

describe(askForOlder, () => {
  it('counts the ask until the end is reached', () => {
    const done = { ...LOADED, exhausted: true };

    expect(askForOlder(LOADED).olderRequests).toBe(1);
    expect(askForOlder(done)).toBe(done);
  });
});

describe(askToCatchUp, () => {
  it.each(['loaded', 'error'] as const)('counts the ask of a %s buffer with posts', (load) => {
    expect(askToCatchUp({ ...LOADED, load }).catchUps).toBe(1);
  });

  it.each(['idle', 'loading'] as const)('leaves a buffer that is %s alone', (load) => {
    const waiting = { ...LOADED, load };

    expect(askToCatchUp(waiting)).toBe(waiting);
  });

  it('leaves a buffer holding only client messages alone', () => {
    const line = { date: new Date(TEST_DATE), level: 'info', text: 'hi' } as const;
    const chatter = appendSystem({ ...EMPTY_BUFFER, load: 'loaded' }, line, 1);

    expect(askToCatchUp(chatter)).toBe(chatter);
  });

  it('counts the asks of single sources, on top of the whole window’s', () => {
    const home = { accountKey: 'a', source: 'home' } as const;
    const local = { accountKey: 'a', source: 'local' } as const;
    const asked = askToCatchUp(askToCatchUp(askToCatchUp(LOADED, [home]), [home]));

    expect([catchUpsOf(asked, home), catchUpsOf(asked, local)]).toStrictEqual([3, 1]);
    expect(askToCatchUp(LOADED, [])).toBe(LOADED);
  });

  it('is reached by the catchUp action', () => {
    const posted = appReducer(initialAppState(), {
      type: 'statuses',
      windowId: STATUS_WINDOW_ID,
      statuses: [status('1')],
      where: 'newer',
    });
    const loaded = appReducer(posted, {
      type: 'load',
      windowId: STATUS_WINDOW_ID,
      load: 'loaded',
    });
    const asked = appReducer(loaded, { type: 'catchUp', windowId: STATUS_WINDOW_ID });

    expect(bufferFor(asked, STATUS_WINDOW_ID).catchUps).toBe(1);
  });
});
