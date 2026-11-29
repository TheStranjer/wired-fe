/**
 * Who a Matrix room command acts as (WFE-372, decision 6): the account of the
 * focused window (the active account for windows with none), with the
 * homeserver connection its calls go through. Nothing is guessed: no account,
 * or an account whose instance has no `matrix` capability, is one refusal, so
 * `/join`, `/part` and the rest only say what they do.
 */

import { NOT_LOGGED_IN, fail } from './outcome';
import type { CommandContext, CommandOutcome } from './types';
import type { MatrixSession } from '../api/matrix/request';
import { requireFeature } from '../capabilities/requireFeature';
import { t } from '../i18n/translate';
import { type Result, err, errorOr, ok } from '../lib/result';
import { matrixMediaSession } from '../state/roomWindow';
import { accountByKey, windowAccountKey } from '../state/selectors';
import { activeWindow } from '../windows/model';

/** The account a room command acts as and how to reach its homeserver. */
type MatrixActor = {
  readonly accountKey: string;
  readonly session: MatrixSession;
};

/** The acting account of the focused window, or the refusal to give. */
export function resolveActor(context: CommandContext): Result<MatrixActor, CommandOutcome> {
  const { state } = context;
  const account = accountByKey(state, windowAccountKey(state, activeWindow(state.windows).id));
  if (account === null) {
    return err(NOT_LOGGED_IN);
  }
  const session = matrixMediaSession(state, account.key);
  if (session === null) {
    const gate = requireFeature(context, account.key, 'matrix');
    return err(fail(errorOr(gate, t('commands.room.no_homeserver'))));
  }
  return ok({ accountKey: account.key, session });
}
