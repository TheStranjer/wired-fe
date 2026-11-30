/**
 * What every screen of the Matrix account window is given (WFE-356): the
 * account it acts for and the two connections that account has, one to its
 * homeserver and one to its Wired instance.
 */

import type { MatrixSession } from '../../api/matrix/request';
import type { ApiSession } from '../../api/session';

/** The account of the window, as a screen sees it. */
export type ScreenProps = {
  readonly accountKey: string;
  /** The account's Matrix user id. */
  readonly userId: string;
  readonly matrix: MatrixSession;
  readonly api: ApiSession;
};
