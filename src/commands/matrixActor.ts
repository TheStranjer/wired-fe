/**
 * Who a Matrix room command acts as (WFE-372, decision 6): the account of the
 * focused window (the active account for windows with none), with the
 * session its calls go through (the account's bound Matrix session, so an
 * expired token is refreshed, WFE-408). Nothing is guessed: no account, an
 * instance without the `matrix` capability, or an account without a Matrix
 * identity is one refusal, the last telling the user to run `/matrix enable`,
 * so `/join`, `/part` and the rest only say what they do.
 */

import { NOT_LOGGED_IN, fail } from './outcome';
import type { CommandContext, CommandOutcome } from './types';
import type { BoundMatrixSession } from '../api/matrix/request';
import { requireFeature } from '../capabilities/requireFeature';
import { t } from '../i18n/translate';
import { type Result, err, ok } from '../lib/result';
import { accountByKey, windowAccountKey } from '../state/selectors';
import { activeWindow } from '../windows/model';

/** The account a room command acts as, its Matrix user id and how to reach its homeserver. */
export type MatrixActor = {
  readonly accountKey: string;
  readonly userId: string;
  readonly session: BoundMatrixSession;
};

/** The acting account of the focused window, or the refusal to give. */
export function resolveActor(context: CommandContext): Result<MatrixActor, CommandOutcome> {
  const { state } = context;
  const account = accountByKey(state, windowAccountKey(state, activeWindow(state.windows).id));
  if (account === null) {
    return err(NOT_LOGGED_IN);
  }
  const gate = requireFeature(context, account.key, 'matrix');
  if (!gate.ok) {
    return err(fail(gate.error));
  }
  if (account.matrix === null || account.matrix === undefined) {
    return err(
      fail(t('commands.room.matrix_not_enabled', { handle: account.handle, enable: 'enable' })),
    );
  }
  const session = context.matrixSession(account.key);
  if (session === null) {
    return err(fail(t('commands.room.no_homeserver')));
  }
  return ok({ accountKey: account.key, userId: account.matrix.userId, session });
}
