/**
 * The `#/matrix/account?action=<action>&device_id=<id>` route (decision 4,
 * WFE-356): a Matrix client sends the reader to `/matrix/account?...` on this
 * origin to manage their account (the `account_management_uri` of wired-be's
 * `auth_metadata`), startup turns the path into this hash (`pathToHash`), and
 * the account screen reads the request out of it. Pure: nothing here reads the
 * address bar.
 */

/** What a Matrix client asked for on the account page. */
export type MatrixAccountRequest = {
  /** The `action` parameter, e.g. `org.matrix.sessions_list`; the sessions list when the link names none. */
  readonly action: string;
  /** The `device_id` parameter of a device action, or null. */
  readonly deviceId: string | null;
};

/** The route: its keyword, then an optional query. */
const ROUTE = /^#\/matrix\/account(?:\?(.*))?$/u;

/** The action of a link that names none: the account's dashboard is its list of sessions. */
const DEFAULT_ACTION = 'org.matrix.sessions_list';

/**
 * The request of the `#/matrix/account?...` route {@link hash} spells
 * (`window.location.hash`), or null when it is some other hash. A repeated
 * parameter keeps its last value; an empty one counts as absent.
 */
export function parseMatrixAccountRoute(hash: string): MatrixAccountRequest | null {
  const match = ROUTE.exec(hash);
  if (match === null) {
    return null;
  }
  const params = new URLSearchParams(match[1] ?? '');
  const action = params.get('action') ?? '';
  const deviceId = params.get('device_id') ?? '';
  return {
    action: action === '' ? DEFAULT_ACTION : action,
    deviceId: deviceId === '' ? null : deviceId,
  };
}
