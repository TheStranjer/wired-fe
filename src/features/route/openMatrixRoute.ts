/**
 * Opening a Matrix hash route's window (decision 4, WFE-375): {@link
 * openMatrixRoute} maps one parsed Matrix route onto the room window for the
 * account whose session is given. An alias is resolved first (`GET
 * /directory/room/{alias}`); a room the account has joined opens as a room
 * window, `here`, and one it has not says so inside the window, where a join
 * prompt will go. A route with an event highlights it: the room's timeline is
 * used when it already holds the event, else the events around it are fetched
 * (`GET /rooms/{roomId}/context/{eventId}`) and merged in. A Matrix user has no
 * profile window yet, so a line says who it is. A failed call prints why into
 * the status window and opens nothing.
 */

import { type ApiError, describeApiError } from '../../api/errors';
import { getEventContext } from '../../api/matrix/context';
import { resolveAlias } from '../../api/matrix/directory';
import { getJoinedRooms } from '../../api/matrix/joinedRooms';
import { t } from '../../i18n/translate';
import type { MatrixRoute } from '../../lib/matrixRoute';
import type { MatrixSession } from '../../matrix/session';
import { type AppState, printAction } from '../../state/appState';
import { openRoom } from '../../state/roomWindow';
import type { Dispatch } from '../../state/StateContext';
import { STATUS_WINDOW_ID, windowId } from '../../windows/model';

/** How many events around the linked one `/context` is asked for, before and after together. */
const CONTEXT_LIMIT = 20;

/** Who opens the Matrix route: the account's session, where actions go, and the state as it is now. */
export type MatrixRouteTarget = {
  readonly session: MatrixSession;
  readonly dispatch: Dispatch;
  readonly getState: () => AppState;
};

/** Print why {@link error} stopped the route into the status window. */
function report(target: MatrixRouteTarget, error: ApiError): void {
  target.dispatch(printAction(STATUS_WINDOW_ID, 'error', describeApiError(error)));
}

/** Whether the room {@link roomId} of the account already holds event {@link eventId} in its timeline. */
function isLoaded(target: MatrixRouteTarget, roomId: string, eventId: string): boolean {
  const { accountKey } = target.session;
  const room = target.getState().matrix.get(accountKey)?.rooms.get(roomId);
  return room?.timeline.byId.has(eventId) ?? false;
}

/** Highlight event {@link eventId} of room {@link roomId}, fetching the events around it first unless they are loaded. */
async function focusEvent(
  target: MatrixRouteTarget,
  roomId: string,
  eventId: string,
): Promise<void> {
  const { accountKey } = target.session;
  if (isLoaded(target, roomId, eventId)) {
    target.dispatch({ type: 'matrixFocused', accountKey, roomId, eventId, context: null });
    return;
  }
  const found = await getEventContext(target.session, {
    roomId,
    eventId,
    limit: CONTEXT_LIMIT,
  });
  if (found.ok) {
    const context = found.value;
    target.dispatch({ type: 'matrixFocused', accountKey, roomId, eventId, context });
  } else {
    report(target, found.error);
  }
}

/** Open room {@link roomId}, at {@link eventId} when there is one, or say the account is not in it. */
async function openIn(
  target: MatrixRouteTarget,
  roomId: string,
  eventId: string | undefined,
): Promise<void> {
  const joined = await getJoinedRooms(target.session);
  if (!joined.ok) {
    report(target, joined.error);
    return;
  }
  const { accountKey } = target.session;
  target.dispatch(openRoom(accountKey, roomId, 'here'));
  if (!joined.value.includes(roomId)) {
    const room = windowId({ kind: 'room', accountKey, target: roomId });
    target.dispatch(
      printAction(room, 'info', t('features.route.matrix_not_joined', { room: roomId })),
    );
  } else if (eventId !== undefined) {
    await focusEvent(target, roomId, eventId);
  }
}

/** Open the room the alias {@link alias} names. */
async function openAlias(target: MatrixRouteTarget, alias: string): Promise<void> {
  const resolved = await resolveAlias(target.session, alias);
  if (resolved.ok) {
    await openIn(target, resolved.value.roomId, undefined);
  } else {
    report(target, resolved.error);
  }
}

/** Open what the Matrix {@link route} names for {@link target}'s account. */
export async function openMatrixRoute(
  route: MatrixRoute,
  target: MatrixRouteTarget,
): Promise<void> {
  if (route.kind === 'matrixAlias') {
    await openAlias(target, route.value);
  } else if (route.kind === 'matrixRoom') {
    await openIn(target, route.value, route.event);
  } else {
    const line = t('features.route.matrix_user', { user: route.value });
    target.dispatch(printAction(STATUS_WINDOW_ID, 'info', line));
  }
}
