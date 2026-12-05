/** Tests for a catch-up signal reaching the buffers through the reducer (decision 21). */
import { describe, expect, it } from 'vitest';

import type { AppState } from './appState';
import { catchUpsOf } from './bufferAsks';
import { publishedAction, signalAction } from './catchUpSignal';
import { appReducer } from './reducer';
import { bufferFor } from './selectors';
import { A_HOME, A_LOCAL, B_HOME, feed } from '../test/feedHost';
import { A_ACCOUNT, feedState, feedWindowId } from '../test/feedWindow';
import { status } from '../test/fixtures';
import { type WindowRef, windowId } from '../windows/model';

const HOME: WindowRef = { kind: 'home', accountKey: A_ACCOUNT.key, target: null };
const LOCAL: WindowRef = { kind: 'local', accountKey: A_ACCOUNT.key, target: null };
const FEED = feedWindowId('f1');

/** {@link state} with one post in window {@link id}, loaded. */
function filled(state: AppState, id: string): AppState {
  const posted = appReducer(state, {
    type: 'statuses',
    windowId: id,
    statuses: [status('1')],
    where: 'newer',
  });
  return appReducer(posted, { type: 'load', windowId: id, load: 'loaded' });
}

/** A feed, a home and a local window, each with a post. */
function desk(): AppState {
  const base = feedState([feed([A_HOME, A_LOCAL, B_HOME])]);
  const opened = [HOME, LOCAL].reduce(
    (state, ref) =>
      appReducer(state, { type: 'windows', action: { type: 'open', ref, title: ref.kind } }),
    base,
  );
  return [FEED, windowId(HOME), windowId(LOCAL)].reduce(filled, opened);
}

/** How often home, local and the feed's three sources were asked. */
function asks(state: AppState): readonly number[] {
  const merged = bufferFor(state, FEED);
  return [
    bufferFor(state, windowId(HOME)).catchUps,
    bufferFor(state, windowId(LOCAL)).catchUps,
    ...[A_HOME, A_LOCAL, B_HOME].map((ref) => catchUpsOf(merged, ref)),
  ];
}

describe('the catchUpSignal action', () => {
  it('asks every buffer-backed window once on the network coming back', () => {
    const asked = appReducer(desk(), signalAction({ kind: 'online' }));

    expect(asks(asked)).toStrictEqual([1, 1, 1, 1, 1]);
  });

  it('asks a feed only for the reconnected account’s sources', () => {
    const signal = { kind: 'streamReconnected', account: A_ACCOUNT.key } as const;
    const asked = appReducer(desk(), signalAction(signal));

    expect(asks(asked)).toStrictEqual([1, 1, 1, 1, 0]);
  });

  it('asks home and the feed’s home source after a post, counting each time', () => {
    const once = appReducer(desk(), publishedAction(A_ACCOUNT.key));
    const twice = appReducer(once, publishedAction(A_ACCOUNT.key));

    expect(asks(twice)).toStrictEqual([2, 0, 2, 0, 0]);
  });

  it('changes nothing when no window can be asked', () => {
    const state = feedState([feed([A_HOME])]);

    expect(appReducer(state, signalAction({ kind: 'online' }))).toBe(state);
  });
});
