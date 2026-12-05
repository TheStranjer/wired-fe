/**
 * The way from a draft's row back to its box (WFE-465), through the open
 * paths there already are: a fresh composer, the thread window a reply box
 * docks under, the DM window, or — for a composer bound to a post, which is
 * fetched first — the reply, quote or edit composer. The box that opens
 * restores the draft itself (src/views).
 */

import { getStatus } from '../../api/endpoints/statusRead';
import { getStatusSource } from '../../api/endpoints/statusSource';
import { describeApiError } from '../../api/errors';
import type { Status } from '../../api/schemas/status';
import type { ClickModifiers } from '../../lib/clickModifiers';
import { type Result, err, ok } from '../../lib/result';
import type { AppState } from '../../state/appState';
import { composerWindowFor } from '../../state/composerWindow';
import { dmWindowOpen } from '../../state/dmWindow';
import type { ComposerFields } from '../../state/draft';
import { type DraftTarget, type SavedDraft, parseDraftContext } from '../../state/drafts';
import { type OpenAction, resolveReplyPlacement } from '../../state/placement';
import { clickOpen } from '../../state/placementFromClick';
import { type RefreshDeps, withFreshToken } from '../../state/refreshSession';
import { replyFields } from '../../state/replyDraft';
import { accountByKey } from '../../state/selectors';
import type { Dispatch } from '../../state/StateContext';
import { threadWindowOpen } from '../../state/threadWindow';
import { windowId } from '../../windows/model';

/** What opening a draft works with. */
export type OpenDeps = {
  readonly state: AppState;
  readonly dispatch: Dispatch;
  readonly refresh: RefreshDeps;
  readonly accountKey: string;
};

/** The post a composer is bound to. */
type Binding = { readonly kind: 'reply' | 'quote' | 'edit'; readonly id: string };

/** The window a draft opens without fetching anything; null for a bound composer. */
function plainWindow(deps: OpenDeps, draft: SavedDraft, target: DraftTarget): OpenAction | null {
  const { accountKey, state } = deps;
  switch (target.kind) {
    case 'new':
      return composerWindowFor(accountKey, state.windows.windows);
    case 'dm':
      return dmWindowOpen(accountKey, target.id);
    case 'reply':
      return draft.box === 'thread' ? threadWindowOpen(target.id, accountKey, target.id) : null;
    case 'quote':
    case 'edit':
      return null;
  }
}

/** What the composer bound to {@link status} opens with. */
async function boundFields(
  deps: OpenDeps,
  kind: Binding['kind'],
  status: Status,
): Promise<Result<Partial<ComposerFields>, string>> {
  const { accountKey, state, refresh } = deps;
  const bound = { status, accountKey };
  if (kind === 'quote') {
    return ok({ quoteOf: bound });
  }
  if (kind === 'reply') {
    const ownAcct = accountByKey(state, accountKey)?.handle ?? '';
    const { defaultVisibility } = state.settings;
    return ok(replyFields(status, { ownAcct, accountKey, defaultVisibility }));
  }
  const source = await withFreshToken(
    refresh,
    accountKey,
    async (session) => await getStatusSource(session, status.id),
  );
  if (!source.ok) {
    return err(describeApiError(source.error));
  }
  const { text, spoiler_text: spoiler } = source.value;
  return ok({ text, spoiler, visibility: status.visibility, editing: bound });
}

/** Fetch the bound post and open its composer, placed as a reply composer is. */
async function openBound(deps: OpenDeps, binding: Binding): Promise<string | null> {
  const { accountKey, state, dispatch, refresh } = deps;
  const found = await withFreshToken(
    refresh,
    accountKey,
    async (session) => await getStatus(session, binding.id),
  );
  if (!found.ok) {
    return describeApiError(found.error);
  }
  const patch = await boundFields(deps, binding.kind, found.value);
  if (!patch.ok) {
    return patch.error;
  }
  const action = composerWindowFor(accountKey, state.windows.windows);
  const placement = resolveReplyPlacement(state.settings, null);
  dispatch(
    placement === 'here' ? { type: 'windows', action } : { type: 'openPlaced', action, placement },
  );
  dispatch({ type: 'composerEdit', windowId: windowId(action.ref), patch: patch.value });
  return null;
}

/**
 * Open the box of {@link draft}, placed as {@link click} says where it needs
 * no fetch. Resolves to the message to show, or null once the box is open.
 */
export async function openDraft(
  deps: OpenDeps,
  draft: SavedDraft,
  click: ClickModifiers,
): Promise<string | null> {
  const target = parseDraftContext(draft.context);
  if (target === null) {
    return null;
  }
  const action = plainWindow(deps, draft, target);
  if (action !== null) {
    deps.dispatch(clickOpen(deps.state.settings, action, click));
    return null;
  }
  return await openBound(deps, target as Binding);
}
