/**
 * What the admin window tests share (AGENTS.md "Testing"): lain signed in on a
 * Wired instance with their admin window open, a stand-in for the instance's
 * config endpoint that answers like the recorded fixture and remembers what
 * was posted, and the recorded answer changed one subkey at a time. Drawing
 * the window is each test file's own, since a test helper may not import a feature.
 */
import { HttpResponse, http } from 'msw';

import { signedInOn } from './backendSessions';
import { server } from './server';
import { accountKey, type StoredAccount } from '../accounts/accountStore';
import wired from '../api/fixtures/adminConfig/wired.json';
import { accountWindowOpen } from '../state/accountWindow';
import { type AppState, initialAppState } from '../state/appState';
import { appReducer } from '../state/reducer';
import { windowId } from '../windows/model';

/** The instance. */
const ADMIN_ORIGIN = 'https://wired.example';

/** Where the config is read and written. */
const ADMIN_URL = `${ADMIN_ORIGIN}/api/v1/pleroma/admin/config`;

/** The signed-in admin. */
const ADMIN: StoredAccount = {
  key: accountKey(ADMIN_ORIGIN, '1'),
  origin: ADMIN_ORIGIN,
  accountId: '1',
  handle: 'lain@wired.example',
  token: 'never-logged',
  refreshToken: null,
  expiresAt: null,
};

/** The id of the admin's admin window. */
export const ADMIN_WINDOW = windowId(accountWindowOpen('admin', ADMIN, ADMIN.key).ref);

/** An answer of the config endpoint, as the fixture records one. */
export type Answer = { readonly configs: readonly object[]; readonly need_reboot: boolean };

/** The recorded answer with the `:connected` subkey {@link subkey} set to {@link value}. */
export function withSetting(subkey: string, value: boolean | string): Answer {
  const configs = wired.configs.map((entry) =>
    entry.key === ':connected'
      ? {
          ...entry,
          value: entry.value.map((pair) =>
            pair.tuple[0] === `:${subkey}` ? { tuple: [pair.tuple[0], value] } : pair,
          ),
        }
      : entry,
  );
  return { ...wired, configs };
}

/** The recorded answer without the `:connected` subkey {@link subkey}. */
export function withoutSetting(subkey: string): Answer {
  const configs = wired.configs.map((entry) =>
    entry.key === ':connected'
      ? { ...entry, value: entry.value.filter((pair) => pair.tuple[0] !== `:${subkey}`) }
      : entry,
  );
  return { ...wired, configs };
}

/** How the stand-in answers: what a read says before and after a write, and how a write is received. */
export type Serving = {
  readonly before?: object;
  readonly after?: object;
  readonly status?: number;
  readonly refusal?: object;
  readonly readStatus?: number;
};

/** Serve the config endpoint as {@link serving} says; the bodies POSTed are pushed to the list returned. */
export function serveAdmin(serving: Serving = {}): unknown[] {
  const posted: unknown[] = [];
  server.use(
    http.get(ADMIN_URL, () => {
      const body = posted.length === 0 ? (serving.before ?? wired) : (serving.after ?? wired);
      return HttpResponse.json(body, { status: serving.readStatus ?? 200 });
    }),
    http.post(ADMIN_URL, async ({ request }) => {
      posted.push(await request.json());
      return serving.refusal === undefined
        ? HttpResponse.json({ configs: [], need_reboot: false })
        : HttpResponse.json(serving.refusal, { status: serving.status ?? 422 });
    }),
  );
  return posted;
}

/** The state with lain signed in on an instance detected as {@link capabilities}, their admin window open, naming {@link windowKey}'s account. */
export function adminState(
  capabilities: Parameters<typeof signedInOn>[1],
  windowKey: string | null = ADMIN.key,
): AppState {
  const base = signedInOn(ADMIN, capabilities).reduce(appReducer, initialAppState());
  const action = accountWindowOpen('admin', ADMIN, ADMIN.key);
  return appReducer(base, {
    type: 'windows',
    action: { ...action, ref: { ...action.ref, accountKey: windowKey } },
  });
}

/** The id of the admin window that names {@link windowKey}'s account (lain's by default). */
export function adminWindowId(windowKey: string | null = ADMIN.key): string {
  return windowId({ kind: 'admin', accountKey: windowKey, target: null });
}
