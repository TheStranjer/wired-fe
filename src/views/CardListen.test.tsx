/**
 * Tests for the listen line on a card (WFE-444, decision 23): who is asked
 * about, through which account, when nothing is asked, and the loss of the
 * `scrobbles` capability.
 */
import { act, render, screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';

import { CardListen } from './CardListen';
import { dropScrobblesIfUnsupported } from './dropScrobbles';
import { LatestListensProvider } from './LatestListensContext';
import { PostLine } from './PostLine';
import type { ApiError } from '../api/errors';
import type { Status } from '../api/schemas/status';
import type { ProfileStorage } from '../capabilities/profileCache';
import { capabilitiesOn } from '../capabilities/testCapabilities';
import { err, ok } from '../lib/result';
import { initialAppState } from '../state/appState';
import type { ListenDeps } from '../state/latestListens';
import { appReducer, type AppAction } from '../state/reducer';
import { DEFAULT_SETTINGS, type Settings } from '../state/settings';
import { AppStateProvider } from '../state/StateContext';
import { accountOn, signedInOn } from '../test/backendSessions';
import { status } from '../test/fixtures';
import { listen } from '../test/listens';
import { server } from '../test/server';
import { windowId, type WindowRef } from '../windows/model';

const ORIGIN = 'https://wired.example';
const ACCOUNT = accountOn(ORIGIN, 'lain');
const HOME: WindowRef = { kind: 'home', accountKey: ACCOUNT.key, target: null };
const STORAGE: ProfileStorage = {
  get: () => undefined,
  set: () => true,
  remove: () => undefined,
};

const AUTHOR = { ...status('x').account, id: 'author' };
const BOOSTED = { ...status('x').account, id: 'boosted' };
const POST = status('p', { account: AUTHOR });
const BOOST = status('p', { account: AUTHOR, reblog: status('o', { account: BOOSTED }) });

const SONG = listen('1', { title: 'Roygbiv', created_at: '2026-12-05T11:59:00.000Z' });
const FOUND = ok({ items: [SONG], links: { next: null, prev: null } });

type Setup = {
  readonly post?: Status;
  readonly settings?: Partial<Settings>;
  readonly ref?: WindowRef;
  readonly flags?: readonly 'scrobbles'[];
};

function stateWith({ post = POST, settings, ref = HOME, flags = ['scrobbles'] }: Setup) {
  const actions: readonly AppAction[] = [
    ...signedInOn(ACCOUNT, capabilitiesOn('wired', flags)),
    { type: 'windows', action: { type: 'open', ref, title: 'w' } },
    { type: 'statuses', windowId: windowId(ref), statuses: [post], where: 'newer' },
  ];
  return actions.reduce(appReducer, initialAppState({ ...DEFAULT_SETTINGS, ...settings }));
}

/** Let {@link ms} pass, with every answer due in it. */
async function settled(ms = 0): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

function fetching(): Mock<ListenDeps['fetch']> {
  return vi.fn(async () => await Promise.resolve(FOUND));
}

async function show(setup: Setup = {}, fetch = fetching()): Promise<Mock<ListenDeps['fetch']>> {
  const { post = POST, ref = HOME } = setup;
  render(
    <AppStateProvider initial={stateWith(setup)}>
      <LatestListensProvider deps={{ now: () => Date.now(), fetch }} storage={STORAGE}>
        <PostLine lineKey="a0" status={post} windowId={windowId(ref)} />
      </LatestListensProvider>
    </AppStateProvider>,
  );
  await settled();
  return fetch;
}

describe('the listen line on a card', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-12-05T12:00:00.000Z') });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the author’s latest listen, asked once', async () => {
    const fetch = await show();

    expect(screen.getByText('Listening to Roygbiv, 1 minute ago')).toBeInTheDocument();
    expect(fetch.mock.calls).toStrictEqual([[{ origin: ORIGIN, token: 'token' }, 'author']]);
  });

  it('asks about the boosted author, not the booster', async () => {
    const fetch = await show({ post: BOOST });

    expect(fetch.mock.calls.map(([, id]) => id)).toStrictEqual(['boosted']);
  });

  it.each<[string, Setup]>([
    ['in IRC lines', { settings: { density: 'lines' } }],
    ['with the setting off', { settings: { listens: false } }],
    ['without the capability', { flags: [] }],
    ['in a signed-out window', { ref: { ...HOME, accountKey: `anon:${ORIGIN}` } }],
  ])('asks and shows nothing %s', async (_, setup) => {
    const fetch = await show(setup);

    expect(fetch).not.toHaveBeenCalled();
    expect(screen.queryByText(/^Listening to/u)).toBeNull();
  });

  it('hides a listen older than the max age', async () => {
    await show({ settings: { listenMaxAge: { amount: 1, unit: 'minutes' } } });
    await settled(15_000);

    expect(screen.queryByText(/^Listening to/u)).toBeNull();
  });

  it('stops asking once the instance answers 404', async () => {
    const gone: ApiError = { kind: 'http', status: 404, message: 'gone' };
    const fetch: Mock<ListenDeps['fetch']> = vi.fn(async () => await Promise.resolve(err(gone)));
    await show({}, fetch);
    await settled(10 * 60_000);

    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('sends a queued card’s request once a slot frees', async () => {
    const fetch = fetching();
    render(
      <AppStateProvider initial={stateWith({})}>
        <LatestListensProvider deps={{ now: () => Date.now(), fetch }} storage={STORAGE}>
          {['a', 'b', 'c', 'd', 'e'].map((id) => (
            <CardListen authorId={id} key={id} lineKey="a0" windowId={windowId(HOME)} />
          ))}
        </LatestListensProvider>
      </AppStateProvider>,
    );
    await settled();

    expect(fetch).toHaveBeenCalledTimes(5);
  });

  it('shows nothing without a cache provided, or for a line the window lacks', async () => {
    render(
      <AppStateProvider initial={stateWith({})}>
        <CardListen authorId="author" lineKey="nope" windowId={windowId(HOME)} />
      </AppStateProvider>,
    );
    await settled();

    expect(screen.queryByText(/^Listening to/u)).toBeNull();
  });
});

describe(dropScrobblesIfUnsupported, () => {
  const sink = () => ({
    storage: STORAGE,
    app: { refresher: null, dispatch: vi.fn<() => void>(), getState: () => initialAppState() },
  });

  it('answers true for a 501 on an origin with no live profile, changing no state', () => {
    const to = sink();

    expect(
      dropScrobblesIfUnsupported(to, ORIGIN, { kind: 'http', status: 501, message: 'no' }),
    ).toBe(true);
    expect(to.app.dispatch).not.toHaveBeenCalled();
  });
});

/** The author as the wire sends an account. */
const WIRE_ACCOUNT = {
  id: 'author',
  username: 'lain',
  acct: 'lain',
  display_name: 'Lain',
  created_at: '2026-01-01T00:00:00.000Z',
  note: '',
  url: 'https://wired.example/@lain',
  avatar: '',
  header: '',
  followers_count: 0,
  following_count: 0,
  statuses_count: 0,
};

describe('the cache’s own request', () => {
  it('asks the instance for the newest listen alone', async () => {
    const asked: string[] = [];
    server.use(
      http.get(`${ORIGIN}/api/v1/pleroma/accounts/author/scrobbles`, ({ request }) => {
        asked.push(new URL(request.url).search);
        const createdAt = new Date().toISOString();
        const wire = { id: '9', account: WIRE_ACCOUNT, title: 'Roygbiv', created_at: createdAt };
        return HttpResponse.json([wire]);
      }),
    );
    render(
      <AppStateProvider initial={stateWith({})}>
        <LatestListensProvider storage={STORAGE}>
          <CardListen authorId="author" lineKey="a0" windowId={windowId(HOME)} />
        </LatestListensProvider>
      </AppStateProvider>,
    );

    const line = await screen.findByText('Listening to Roygbiv, just now');

    expect(line).toBeInTheDocument();
    expect(asked).toStrictEqual(['?limit=1']);
  });
});
