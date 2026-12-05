/**
 * Tests for what a stream tells the unread counts (decision 22): that it is
 * open or not, and each notification it delivers, without asking again.
 */
import { act } from '@testing-library/react';
import type { JSX } from 'react';
import { describe, expect, it } from 'vitest';

import type { StreamDeps } from './streamEntry';
import { useStreams } from './useStreams';
import { initialAppState } from '../state/appState';
import { appReducer } from '../state/reducer';
import { serverCounted } from '../state/unreadCounts';
import { signedInOn } from '../test/backendSessions';
import { notification } from '../test/fixtures';
import { manualScheduler } from '../test/manualScheduler';
import { fakeClient, mount } from '../test/streamHarness';
import { LAIN } from '../test/unread';

/** The component that calls the hook under test. */
function Streams(props: { readonly deps: StreamDeps }): JSX.Element | null {
  useStreams(props.deps);

  return null;
}

describe('the stream and the unread count', () => {
  it('adds one per arriving notification and notes whether the stream is open', () => {
    const client = fakeClient();
    const deps = { connect: client.connect, schedule: manualScheduler().schedule };
    const counted = [
      ...signedInOn(LAIN, null),
      { type: 'unreadCounted', accountKey: LAIN.key, unread: serverCounted('server', 2) } as const,
    ].reduce(appReducer, initialAppState());
    const { live } = mount(counted, <Streams deps={deps} />);
    const listener = client.connections[0]?.listener;

    act(() => {
      listener?.onStatus('open');
      listener?.onEvent({
        kind: 'notification',
        stream: ['user'],
        notification: notification('50', null),
      });
    });

    expect(live.state.unread.get(LAIN.key)?.count).toBe(3);
    expect(live.state.streaming).toStrictEqual(new Set([LAIN.key]));

    act(() => {
      listener?.onStatus('failed');
    });

    expect(live.state.streaming).toStrictEqual(new Set());
  });
});
