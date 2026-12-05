/**
 * Tests for the post language of the composer window (WFE-467): the account's
 * default on the button, a pick carried by the send and kept for the session,
 * "None" sending nothing, a reply taking the answered post's language and an
 * edit offering no picker.
 */
import {
  type BoundFunctions,
  fireEvent,
  type queries,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { LAIN, WIRED, openedComposer } from './composerSession';
import { ComposerWindow } from './ComposerWindow';
import type { AppState } from '../../state/appState';
import { composerWindowOpen } from '../../state/composerWindow';
import type { ComposerFields } from '../../state/draft';
import { appReducer } from '../../state/reducer';
import { AppStateProvider } from '../../state/StateContext';
import { status } from '../../test/fixtures';
import { server } from '../../test/server';

/** Show every composer window of {@link state}, each in a region named by its title. */
function renderComposers(state: AppState): void {
  render(
    <AppStateProvider initial={state}>
      {state.windows.windows
        .filter((win) => win.ref.kind === 'composer')
        .map((win) => (
          <section aria-label={win.title} key={win.id}>
            <ComposerWindow windowId={win.id} />
          </section>
        ))}
    </AppStateProvider>,
  );
}

/** The queries of the composer titled {@link title}. */
function pane(title = 'compose'): BoundFunctions<typeof queries> {
  return within(screen.getByRole('region', { name: title }));
}

/** Two open composers, lain preferring German. */
function twoComposers(): AppState {
  const first = openedComposer([
    { type: 'postLanguagePreferred', accountKey: LAIN.key, language: 'de' },
  ]);
  return appReducer(first, {
    type: 'windows',
    action: composerWindowOpen(LAIN, first.windows.windows),
  });
}

/** One composer holding {@link patch}. */
function patched(patch: Partial<ComposerFields>): AppState {
  const state = openedComposer();
  return appReducer(state, { type: 'composerEdit', windowId: state.windows.activeId, patch });
}

/** The bodies of the creates sent. */
function serveCreate(): unknown[] {
  const bodies: unknown[] = [];
  server.use(
    http.post(`${WIRED}/api/v1/statuses`, async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json(status('9'));
    }),
  );
  return bodies;
}

/** Type into the composer titled `compose` and send. */
function send(): void {
  fireEvent.change(pane().getByRole('textbox', { name: 'Post text' }), {
    target: { value: 'hi' },
  });
  fireEvent.click(pane().getByRole('button', { name: '[ send ]' }));
}

/** Pick the row reading {@link row} in the composer whose button is named {@link from}. */
function pick(from: string, row: string): void {
  fireEvent.click(pane().getByRole('button', { name: `Post language: ${from}` }));
  fireEvent.click(screen.getByText(row));
}

describe('the composer window’s post language', () => {
  it('sends the pick, which becomes the other composers’ default', async () => {
    const bodies = serveCreate();
    renderComposers(twoComposers());
    pick('German, de', 'ja — Japanese');

    expect(
      pane('compose/2').getByRole('button', { name: 'Post language: Japanese, ja' }),
    ).toHaveTextContent('ja▾');

    send();

    await waitFor(() => {
      expect(bodies).toStrictEqual([{ status: 'hi', visibility: 'public', language: 'ja' }]);
    });

    expect(pane().getByRole('button', { name: 'Post language: Japanese, ja' })).toBeInTheDocument();
  });

  it('sends no language for None', async () => {
    const bodies = serveCreate();
    renderComposers(openedComposer());
    pick('English, en', 'None');

    send();

    await waitFor(() => {
      expect(bodies).toStrictEqual([{ status: 'hi', visibility: 'public' }]);
    });
  });

  it('answers in the language of the replied-to post', async () => {
    const bodies = serveCreate();
    const post = status('7', { language: 'ru' });
    renderComposers(patched({ inReplyTo: { status: post, accountKey: LAIN.key } }));

    expect(pane().getByRole('button', { name: 'Post language: Russian, ru' })).toBeInTheDocument();

    send();

    await waitFor(() => {
      expect(bodies).toStrictEqual([
        { status: 'hi', visibility: 'public', language: 'ru', in_reply_to_id: '7' },
      ]);
    });
  });

  it('offers no picker while editing', () => {
    renderComposers(patched({ editing: { status: status('7'), accountKey: LAIN.key } }));

    expect(pane().queryByRole('button', { name: /^Post language/u })).not.toBeInTheDocument();
  });
});
