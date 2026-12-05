/**
 * Tests for what a stream coming back asks of the windows (decision 21):
 * nothing on the first open of a session, one catch-up after a drop.
 */
import { act } from '@testing-library/react';
import type { JSX } from 'react';
import { describe, expect, it } from 'vitest';

import type { StreamDeps } from './streamEntry';
import { useStreams } from './useStreams';
import type { StreamStatus } from '../api/streamClient';
import { bufferFor } from '../state/selectors';
import { A_HOME_REF, A_HOME_WINDOW, catchUpDesk } from '../test/catchUpDesk';
import { manualScheduler } from '../test/manualScheduler';
import { fakeClient, mount } from '../test/streamHarness';

function Streams(props: { readonly deps: StreamDeps }): JSX.Element | null {
  useStreams(props.deps);

  return null;
}

/** How often the home window was asked after its stream reported {@link statuses}. */
function asksAfter(statuses: readonly StreamStatus[]): number {
  const client = fakeClient();
  const deps = { connect: client.connect, schedule: manualScheduler().schedule };
  const { live } = mount(catchUpDesk([A_HOME_REF]), <Streams deps={deps} />);
  for (const status of statuses) {
    act(() => {
      client.connections[0]?.listener.onStatus(status);
    });
  }
  return bufferFor(live.state, A_HOME_WINDOW).catchUps;
}

describe(useStreams, () => {
  it.each([
    [['open'], 0],
    [['failed', 'open'], 0],
    [['open', 'open'], 0],
    [['open', 'failed'], 0],
    [['open', 'failed', 'open'], 1],
    [['failed', 'open', 'failed', 'failed', 'open'], 1],
  ] as const)('after %j has asked %i times', (statuses, asks) => {
    expect(asksAfter(statuses)).toBe(asks);
  });
});
