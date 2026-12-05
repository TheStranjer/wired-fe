/**
 * Integration tests for the automatic catch-up (decision 21) over the shared
 * MSW server: a reconnect catches each concerned window up exactly once, shown
 * or not, and only undrawn windows get a stand-in loader.
 */
import { act, render, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import type { JSX } from 'react';
import { describe, expect, it } from 'vitest';

import { UndrawnCatchUps } from './UndrawnCatchUps';
import { loadWindowKinds } from './windowKinds';
import type { DeviceClass } from '../lib/deviceClass';
import type { AppState } from '../state/appState';
import { concerns, signalAction } from '../state/catchUpSignal';
import { bufferFor } from '../state/selectors';
import { AppStateProvider } from '../state/StateContext';
import { A_HOME_REF, catchUpDesk } from '../test/catchUpDesk';
import { A_HOME, B_HOME, feed } from '../test/feedHost';
import { A_ACCOUNT, B_ACCOUNT } from '../test/feedWindow';
import { status } from '../test/fixtures';
import { manualScheduler } from '../test/manualScheduler';
import { server } from '../test/server';
import { fakeClient, mount } from '../test/streamHarness';
import type { StreamDeps } from '../views/streamEntry';
import { useStreams } from '../views/useStreams';
import { EMPTY_DESKTOP, splitDesktop } from '../windows/desktopPanes';
import { STATUS_WINDOW_ID, type WindowKind, type WindowRef, windowId } from '../windows/model';

function mine(kind: WindowKind, target: string | null = null): WindowRef {
  return { kind, accountKey: A_ACCOUNT.key, target };
}

const FEED: WindowRef = { kind: 'feed', accountKey: null, target: 'f1' };
const REFS: readonly WindowRef[] = [
  A_HOME_REF,
  mine('local'),
  mine('federated'),
  mine('hashtag', 'lain'),
  mine('notifications'),
  mine('bookmarks'),
  mine('thread', '5'),
  mine('profile', '9'),
  mine('listens', '9'),
  mine('dm', 'alice@other.example'),
  mine('list', '7'),
  mine('search', 'lain'),
  { kind: 'home', accountKey: B_ACCOUNT.key, target: null },
  FEED,
];

/** Answer every read with something empty, recording what was asked. */
function serveAll(): string[] {
  const asked: string[] = [];
  server.use(
    http.get('*', ({ request }) => {
      const url = new URL(request.url);
      const local = url.searchParams.get('local') === 'true' ? '?local' : '';
      asked.push(`${url.host}${url.pathname.replace('/api/v1', '')}${local}`);
      if (url.pathname.endsWith('/context')) {
        return HttpResponse.json({ ancestors: [], descendants: [] });
      }
      return HttpResponse.json(url.pathname.endsWith('/statuses/5') ? status('5') : []);
    }),
  );
  return asked;
}

function Streams(props: { readonly deps: StreamDeps }): JSX.Element {
  useStreams(props.deps);
  return <UndrawnCatchUps />;
}

/** The desk with the status window in the second pane and A's home in the first. */
function splitState(focused: string | null): AppState {
  const state = catchUpDesk([A_HOME_REF]);
  const first = splitDesktop(EMPTY_DESKTOP, 'row', 'p1', windowId(A_HOME_REF));
  const both = splitDesktop(first, 'row', 'p2', STATUS_WINDOW_ID);
  return {
    ...state,
    layout: { ...state.layout, desktops: [{ ...both, focusedPaneId: focused }], active: 0 },
  };
}

/** Mount the stand-ins over {@link initial} and report the network coming back. */
function goOnline(initial: AppState, deviceClass: DeviceClass): void {
  const { live } = mount(initial, <UndrawnCatchUps deviceClass={deviceClass} />);
  act(() => {
    live.dispatch(signalAction({ kind: 'online' }));
  });
}

/** Every kind's definition. */
function definitions() {
  const loaded = loadWindowKinds();
  if (!loaded.ok) {
    throw new Error(loaded.error);
  }
  return [...loaded.value.values()];
}

describe(UndrawnCatchUps, () => {
  it('catches each concerned window up exactly once on a reconnect', async () => {
    const asked = serveAll();
    const client = fakeClient();
    const deps = { connect: client.connect, schedule: manualScheduler().schedule };
    mount(catchUpDesk(REFS, [feed([A_HOME, B_HOME])]), <Streams deps={deps} />);
    const listener = client.connections[0]?.listener;

    act(() => {
      listener?.onStatus('open');
    });
    act(() => {
      listener?.onStatus('failed');
    });
    act(() => {
      listener?.onStatus('open');
    });

    await waitFor(() => {
      expect(asked.toSorted()).toStrictEqual([
        'a.example/accounts/9/statuses',
        'a.example/bookmarks',
        'a.example/conversations',
        'a.example/notifications',
        'a.example/pleroma/accounts/9/scrobbles',
        'a.example/statuses/5',
        'a.example/statuses/5/context',
        'a.example/timelines/home',
        'a.example/timelines/home',
        'a.example/timelines/list/7',
        'a.example/timelines/public',
        'a.example/timelines/public?local',
        'a.example/timelines/tag/lain',
      ]);
    });
  });

  it.each([
    ['desktop', 'p2', 0],
    ['mobile', 'p1', 0],
    ['mobile', 'p2', 1],
    ['mobile', null, 0],
  ] as const)(
    'stands in on a %s only for what is not drawn (focus %s)',
    async (device, focus, count) => {
      const asked = serveAll();

      goOnline(splitState(focus), device);

      await waitFor(() => {
        expect(asked).toHaveLength(count);
      });
    },
  );

  it('stands in for every window of a mobile device with an empty desktop', async () => {
    const asked = serveAll();
    const state = catchUpDesk([A_HOME_REF]);
    const empty = { ...state.layout, desktops: [EMPTY_DESKTOP], active: 0 };

    goOnline({ ...state, layout: empty }, 'mobile');

    await waitFor(() => {
      expect(asked).toStrictEqual(['a.example/timelines/home']);
    });
  });

  it('asks nothing for a notifications window still holding another filter’s list', async () => {
    const asked = serveAll();
    const notifications = mine('notifications');
    const state = catchUpDesk([notifications, A_HOME_REF]);
    const id = windowId(notifications);
    const held = { ...bufferFor(state, id), listKey: 'another' };
    const buffers = new Map(state.buffers).set(id, held);

    goOnline({ ...state, buffers }, 'desktop');

    await waitFor(() => {
      expect(asked).toStrictEqual(['a.example/timelines/home']);
    });
  });

  it('mounts over windows that have nothing to target', () => {
    const state = catchUpDesk([
      mine('profile'),
      mine('hashtag'),
      mine('listens'),
      mine('list'),
      { kind: 'feed', accountKey: null, target: null },
    ]);

    expect(() =>
      render(
        <AppStateProvider initial={state}>
          <UndrawnCatchUps />
        </AppStateProvider>,
      ),
    ).not.toThrow();
  });

  it('has a stand-in for exactly the kinds a signal can concern', () => {
    const kinds = definitions();
    const without = kinds.filter((definition) => {
      const ref = mine(definition.kind);
      const win = { id: 'w', ref, title: 'w', unread: 0, highlight: false, display: {} };
      return concerns({ kind: 'online' }, win, []) !== (definition.CatchUp !== undefined);
    });

    expect(kinds.length).toBeGreaterThan(0);
    expect(without).toStrictEqual([]);
  });
});
