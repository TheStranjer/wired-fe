/**
 * The follow request tests' shared session: lain, a locked account whose
 * notifications window holds a follow request from bob and a favourite, a
 * second account on another instance, and handlers for the instance's side.
 */
import { HttpResponse, http } from 'msw';
import * as v from 'valibot';

import { fakeCommandContext } from './commandContext';
import { TEST_DATE, status } from './fixtures';
import { server } from './server';
import type { StoredAccount } from '../accounts/accountStore';
import { type Notification, NotificationSchema } from '../api/schemas/notification';
import type { CommandContext } from '../commands/types';
import type { AppState } from '../state/appState';
import { initialAppState } from '../state/appState';
import { type AppAction, appReducer } from '../state/reducer';
import { bufferFor } from '../state/selectors';
import { type WindowRef, windowId } from '../windows/model';

export const ORIGIN = 'https://wired.example';
export const OTHER_ORIGIN = 'https://other.example';

/** An account stored for {@link handle} on {@link origin}. */
function stored(origin: string, id: string, handle: string): StoredAccount {
  return {
    key: `${origin}#${id}`,
    origin,
    accountId: id,
    handle,
    token: `token-${id}`,
    refreshToken: null,
    expiresAt: null,
  };
}

export const LAIN = stored(ORIGIN, '1', 'lain@wired.example');
export const ALICE = stored(OTHER_ORIGIN, '5', 'alice@other.example');

/** An account as the wire sends it. */
export function wireAccount(id: string, acct: string, name = 'Bob'): Record<string, unknown> {
  return {
    id,
    username: acct.split('@')[0],
    acct,
    display_name: name,
    created_at: TEST_DATE,
    note: '',
    url: `${ORIGIN}/@${acct}`,
    avatar: `${ORIGIN}/avi.png`,
    header: `${ORIGIN}/banner.png`,
    followers_count: 0,
    following_count: 0,
    statuses_count: 0,
  };
}

export const BOB_WIRE = wireAccount('2', 'bob');

/** A notification of {@link type} from bob. */
export function fromBob(id: string, type: string, post: unknown = null): Notification {
  return v.parse(NotificationSchema, {
    id,
    type,
    created_at: TEST_DATE,
    account: BOB_WIRE,
    status: post,
  });
}

const NOTES: WindowRef = { kind: 'notifications', accountKey: LAIN.key, target: null };
export const NOTES_ID = windowId(NOTES);

/** The key of bob's request line, which its window labels `a1`. */
export const REQUEST_KEY = 'notif:n2';

/** The session: a favourite (labelled `a0`) above bob's request (`a1`). */
export function requestSession(...actions: readonly AppAction[]): AppState {
  const start: readonly AppAction[] = [
    { type: 'accounts', accounts: [LAIN, ALICE], activeKey: LAIN.key },
    { type: 'windows', action: { type: 'open', ref: NOTES, title: 'notifs' } },
    {
      type: 'notifications',
      windowId: NOTES_ID,
      notifications: [fromBob('n2', 'follow_request'), fromBob('n1', 'favourite', status('p'))],
      where: 'newer',
    },
  ];
  return [...start, ...actions].reduce(appReducer, initialAppState());
}

/** How the instance at {@link ORIGIN} answers; the paths it was posted to. */
export function serveRequests(
  options: {
    readonly origin?: string;
    readonly pending?: readonly unknown[];
    readonly answer?: number;
  } = {},
): string[] {
  const { origin = ORIGIN, pending = [BOB_WIRE], answer = 200 } = options;
  const posted: string[] = [];
  server.use(
    http.get(`${origin}/api/v1/follow_requests`, () => HttpResponse.json([...pending])),
    http.post(`${origin}/api/v1/follow_requests/:id/:action`, ({ request }) => {
      posted.push(new URL(request.url).pathname);
      return answer === 200
        ? HttpResponse.json({ id: '2' })
        : HttpResponse.json({ error: 'nope' }, { status: answer });
    }),
  );
  return posted;
}

/** Answer the lookup on {@link origin} of `acct` with {@link found}, or a 404. */
export function serveLookup(origin: string, found: unknown): string[] {
  const asked: string[] = [];
  server.use(
    http.get(`${origin}/api/v1/accounts/lookup`, ({ request }) => {
      asked.push(new URL(request.url).searchParams.get('acct') ?? '');
      return found === null
        ? HttpResponse.json({ error: 'Record not found' }, { status: 404 })
        : HttpResponse.json(found);
    }),
    http.get(`${origin}/api/v2/search`, () =>
      HttpResponse.json({ accounts: [], statuses: [], hashtags: [] }),
    ),
  );
  return asked;
}

/** A command context over {@link state}, with both accounts stored. */
export function requestContext(state: AppState = requestSession()): CommandContext {
  const context = fakeCommandContext({ state, windows: state.windows });
  context.stores.accounts.add(LAIN);
  context.stores.accounts.add(ALICE);
  return context;
}

/** The session whose notification lines record {@link accountKey} as their fetcher. */
export function fetchedBy(accountKey: string | null): AppState {
  const state = requestSession();
  const buffer = bufferFor(state, NOTES_ID);
  const lines = buffer.lines.map((line) =>
    line.kind === 'notification' ? { ...line, accountKey } : line,
  );
  return { ...state, buffers: new Map(state.buffers).set(NOTES_ID, { ...buffer, lines }) };
}

/** The pending list of {@link ORIGIN} in two pages: {@link first}, then {@link second}. */
export function servePages(first: readonly unknown[], second: readonly unknown[]): void {
  const url = `${ORIGIN}/api/v1/follow_requests`;
  server.use(
    http.get(url, ({ request }) =>
      new URL(request.url).searchParams.has('max_id')
        ? HttpResponse.json([...second])
        : HttpResponse.json([...first], {
            headers: { link: `<${url}?max_id=3>; rel="next"` },
          }),
    ),
  );
}
