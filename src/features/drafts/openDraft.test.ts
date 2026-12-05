/**
 * Tests for the way from a draft back to its box (WFE-465): which window each
 * context opens, how a bound composer is fetched and filled, and the refusals.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { openDraft } from './openDraft';
import type { AppState } from '../../state/appState';
import type { SavedDraft } from '../../state/drafts';
import { type AppAction, appReducer } from '../../state/reducer';
import { savedDraft } from '../../test/draftShelf';
import { server } from '../../test/server';
import {
  ORIGIN,
  THREAD_ACCOUNT,
  THREAD_TARGET,
  serveThread,
  threadState,
} from '../../test/threadWindow';
import { type WindowState, activeWindow } from '../../windows/model';

const CLICK = { button: 0, ctrlKey: false, metaKey: false, shiftKey: false };

/** Open {@link draft} from {@link state}: what it answered and the state it led to. */
async function opened(
  draft: Partial<SavedDraft>,
  state: AppState = threadState(),
): Promise<{ readonly error: string | null; readonly state: AppState }> {
  const actions: AppAction[] = [];
  const dispatch = vi.fn((action: AppAction) => {
    actions.push(action);
  });
  const refresh = { refresher: null, dispatch, getState: () => threadState() };
  const deps = { state, dispatch, refresh, accountKey: THREAD_ACCOUNT.key };
  const error = await openDraft(deps, savedDraft(draft), CLICK);
  return { error, state: actions.reduce(appReducer, state) };
}

/** The active window of {@link state} and the fields it holds as a composer. */
function active(state: AppState): { readonly win: WindowState; readonly fields: unknown } {
  const win = activeWindow(state.windows);
  return { win, fields: state.composers.get(win.id) };
}

/** Serve the source of post five, or refuse it. */
function serveSource(fail = false): void {
  server.use(
    http.get(`${ORIGIN}/api/v1/statuses/5/source`, () =>
      fail
        ? HttpResponse.json({ error: 'Not yours' }, { status: 403 })
        : HttpResponse.json({ id: '5', text: 'as written', spoiler_text: 'cw' }),
    ),
  );
}

describe(openDraft, () => {
  it.each([
    [{ context: 'new' }, 'composer', '1'],
    [{ context: 'dm:alice' }, 'dm', 'alice'],
    [{ context: 'reply:5', box: 'thread' as const }, 'thread', '5'],
  ])('opens %o as a %s window', async (draft, kind, target) => {
    const result = await opened(draft);

    expect(result.error).toBeNull();
    expect(active(result.state).win.ref).toMatchObject({ kind, target });
  });

  it('does nothing for a context it cannot read', async () => {
    const before = threadState();
    const result = await opened({ context: 'what' }, before);

    expect(result).toStrictEqual({ error: null, state: before });
  });

  it.each([
    ['reply:5', 'inReplyTo'],
    ['quote:5', 'quoteOf'],
  ])('fetches the post of %s and binds a composer to it', async (context, binding) => {
    serveThread();

    const result = await opened({ context });

    expect(result.error).toBeNull();
    expect(active(result.state).win.ref.kind).toBe('composer');
    expect(active(result.state).fields).toHaveProperty(`${binding}.status.id`, THREAD_TARGET.id);
  });

  it('opens an edit composer over the source, in place when replies go here', async () => {
    serveThread();
    serveSource();
    const state = threadState();

    const result = await opened(
      { context: 'edit:5' },
      { ...state, settings: { ...state.settings, replyIn: 'here' } },
    );

    expect(active(result.state).fields).toMatchObject({ text: 'as written', spoiler: 'cw' });
  });

  it('binds a reply even when the state no longer lists the account', async () => {
    serveThread();
    const state = threadState();

    const result = await opened({ context: 'reply:5' }, { ...state, accounts: [] });

    expect(result.error).toBeNull();
  });

  it('answers the refusal of the post', async () => {
    serveThread({ status: true });

    const result = await opened({ context: 'reply:5' });

    expect(result.error).toContain('Record not found');
  });

  it('answers the refusal of the source', async () => {
    serveThread();
    serveSource(true);

    const result = await opened({ context: 'edit:5' });

    expect(result.error).toContain('Not yours');
  });
});
