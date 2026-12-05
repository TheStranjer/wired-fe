/**
 * What the shell does about a reading place read elsewhere (decision 22): check
 * on return or on `/place`, queue the questions, and answer `/place go`.
 */
import { t } from '../i18n/translate';
import { printAction } from '../state/appState';
import { checkPlaces, type PlaceAsk } from '../state/placeCheck';
import { goToPlace, type GoDeps } from '../state/placeGo';
import { namePost, type PlacePost } from '../state/placeName';
import type { PlaceRequest } from '../state/placeRequest';
import type { RefreshDeps } from '../state/refreshSession';
import { accountByKey } from '../state/selectors';

/** A question ready to be shown. */
export type NamedAsk = PlaceAsk & { readonly post: PlacePost | null };

/** What answering works with. */
export type PlaceDeps = GoDeps & {
  readonly refresh: RefreshDeps;
  /** Change the questions waiting; the first one is on screen. */
  readonly queue: (change: (asks: readonly NamedAsk[]) => readonly NamedAsk[]) => void;
};

/** `queued` with `found`: an account asked about already keeps its turn. */
function merged(queued: readonly NamedAsk[], found: readonly NamedAsk[]): readonly NamedAsk[] {
  const waiting = new Set(queued.map((ask) => ask.accountKey));
  return [
    ...queued.map((ask) => found.find((one) => one.accountKey === ask.accountKey) ?? ask),
    ...found.filter((ask) => !waiting.has(ask.accountKey)),
  ];
}

/** Check now and queue what there is to ask. */
export async function check(
  deps: PlaceDeps,
): Promise<{ readonly asked: number; readonly failed: boolean }> {
  const { asks, failed } = await checkPlaces(deps);
  const found = await Promise.all(
    asks.map(async (ask) => ({
      ...ask,
      post: await namePost(deps.refresh, ask.accountKey, ask.id),
    })),
  );
  deps.queue((queued) => merged(queued, found));
  return { asked: found.length, failed };
}

/** `/place`: check, and say so when there is nothing to ask. */
async function checkNow(deps: PlaceDeps, windowId: string): Promise<void> {
  const { asked, failed } = await check(deps);
  if (asked > 0) {
    return;
  }
  deps.dispatch(
    failed
      ? printAction(windowId, 'error', t('app.place.unread'))
      : printAction(windowId, 'info', t('app.place.up_to_date')),
  );
}

/** `/place go`: straight to the server's place for the account. */
async function goNow(deps: PlaceDeps, windowId: string, accountKey: string): Promise<void> {
  const markers = await deps.keeper.markers(accountKey, ['home']);
  if (markers === null) {
    deps.dispatch(printAction(windowId, 'error', t('app.place.unread')));
    return;
  }
  if (markers.home === undefined) {
    const handle = String(accountByKey(deps.getState(), accountKey)?.handle);
    deps.dispatch(printAction(windowId, 'info', t('app.place.none', { handle })));
    return;
  }
  deps.queue((queued) => queued.filter((ask) => ask.accountKey !== accountKey));
  goToPlace(deps, accountKey, markers.home.last_read_id);
}

/** Do what `/place` asked. */
export async function answerRequest(deps: PlaceDeps, request: PlaceRequest): Promise<void> {
  await (request.kind === 'check'
    ? checkNow(deps, request.windowId)
    : goNow(deps, request.windowId, request.accountKey));
}
