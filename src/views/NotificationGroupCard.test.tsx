/**
 * Tests for grouped notification cards in a window's scrollback (decision 15):
 * the sentence and its plural forms, the avatars, `show all`, the profile
 * buttons, the feed marker, and IRC lines showing every notification.
 */
import { fireEvent, render, type RenderResult, screen } from '@testing-library/react';
import type { JSX } from 'react';
import { describe, expect, it } from 'vitest';

import { BufferView } from './BufferView';
import type { Notification } from '../api/schemas/notification';
import { type AppState, initialAppState } from '../state/appState';
import { notificationItem } from '../state/feedItem';
import { type AppAction, appReducer } from '../state/reducer';
import { DEFAULT_SETTINGS, type Settings } from '../state/settings';
import { AppStateProvider, useAppDispatch, useAppState } from '../state/StateContext';
import { A_HOME, B_HOME } from '../test/feedItems';
import { A_ACCOUNT, feedState, feedWindowId } from '../test/feedWindow';
import { from } from '../test/groupNotes';
import { installFakeLocale } from '../test/i18n';
import { LINE_SETTINGS } from '../test/lineSettings';
import { GLYPHS } from '../ui/glyphs';
import { type WindowRef, windowId } from '../windows/model';

const REF: WindowRef = { kind: 'notifications', accountKey: A_ACCOUNT.key, target: null };
const WINDOW = windowId(REF);

/** The action that streams `one` into the notifications window. */
function arrival(one: Notification): AppAction {
  return { type: 'notifications', windowId: WINDOW, notifications: [one], where: 'newer' };
}

/** A notifications window that received `notes` in order. */
function seeded(notes: readonly Notification[], settings: Settings = DEFAULT_SETTINGS): AppState {
  const actions: readonly AppAction[] = [
    { type: 'accounts', accounts: [A_ACCOUNT], activeKey: A_ACCOUNT.key },
    { type: 'windows', action: { type: 'open', ref: REF, title: 'notifications' } },
    ...notes.map(arrival),
  ];
  return actions.reduce(appReducer, initialAppState(settings));
}

/** The window titles, and a button that streams `next` in. */
function Probe({ next }: { readonly next: Notification }): JSX.Element {
  const state = useAppState();
  const dispatch = useAppDispatch();
  return (
    <section aria-label="windows">
      {state.windows.windows.map((win) => (
        <span key={win.id}>{win.title}</span>
      ))}
      <button
        onClick={() => {
          dispatch(arrival(next));
        }}
        type="button"
      >
        stream
      </button>
    </section>
  );
}

/** Render the scrollback of window `id` over `state`. */
function show(state: AppState, id: string = WINDOW): RenderResult {
  return render(
    <AppStateProvider initial={state}>
      <BufferView label="log" windowId={id} />
      <Probe next={from('z')} />
    </AppStateProvider>,
  );
}

/** What the scrollback reads. */
function logText(): string {
  return screen.getByRole('log').textContent;
}

const THREE = [from('a'), from('b'), from('c')];

describe('grouped notification cards', () => {
  it.each([
    ['favourite', 'favourite', 'favourited your post'],
    ['reblog', 'boost', 'boosted your post'],
    ['reaction', 'react', 'reacted to your post'],
  ] as const)('words a %s group for one other and for two', (type, name, words) => {
    const { unmount } = show(seeded([from('a', type), from('b', type)]));

    expect(logText()).toContain(`@b@m.example and 1 other ${words}`);

    const glyph = screen.getByRole('log').querySelector('svg[aria-hidden="true"] path');

    expect(glyph).toHaveAttribute('d', GLYPHS[name]);

    unmount();
    show(seeded([from('a', type), from('b', type), from('c', type)]));

    expect(logText()).toContain(`@c@m.example and 2 others ${words}`);
  });

  it('shows a reaction group its emoji', () => {
    const emoji = { emoji: '🔥' };
    show(seeded([from('a', 'reaction', emoji), from('b', 'reaction', emoji)]));

    expect(logText()).toContain('🔥@b@m.example and 1 other');
  });

  it('counts an actor once', () => {
    show(seeded([from('a'), from('a', 'favourite', { id: 'again' })]));

    expect(logText()).toContain('@a@m.example favourited your post');
    expect(screen.getAllByRole('img')).toHaveLength(1);
  });

  it('keeps a sentence that does not start with the name as plain words', () => {
    installFakeLocale({
      views: { notification_card: { favourite_group: 'by {name} and {others} more' } },
    });
    show(seeded(THREE));

    expect(logText()).toContain('by @c@m.example and 2 more');
    expect(screen.queryByRole('button', { name: '@c@m.example' })).toBeNull();
  });

  it('shows the newest three avatars, and none when avatars are off', () => {
    const { unmount } = show(seeded([...THREE, from('d')]));

    expect(screen.getAllByRole('img').map((img) => img.getAttribute('alt'))).toStrictEqual([
      'Avatar of @d@m.example',
      'Avatar of @c@m.example',
      'Avatar of @b@m.example',
    ]);

    unmount();
    show(seeded(THREE, { ...DEFAULT_SETTINGS, avatars: false }));

    expect(screen.queryByRole('img')).toBeNull();
  });

  it('lists everyone once expanded', () => {
    show(seeded(THREE));
    const toggle = screen.getByRole('button', { name: 'show all' });

    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('list')).toBeNull();

    fireEvent.click(toggle);

    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toStrictEqual([
      'C @c@m.example',
      'B @b@m.example',
      'A @a@m.example',
    ]);
  });

  it('stays expanded when a streamed member joins, until closed', () => {
    show(seeded(THREE));
    fireEvent.click(screen.getByRole('button', { name: 'show all' }));

    fireEvent.click(screen.getByRole('button', { name: 'stream' }));

    expect(screen.getAllByRole('listitem')).toHaveLength(4);
    expect(logText()).toContain('@z@m.example and 3 others');

    fireEvent.click(screen.getByRole('button', { name: 'show all' }));

    expect(screen.queryByRole('list')).toBeNull();
  });

  it('names a listed actor with no display name by username', () => {
    const bare = { ...from('a').account, display_name: '' };
    show(seeded([from('a', 'favourite', { account: bare }), from('b')]));

    fireEvent.click(screen.getByRole('button', { name: 'show all' }));

    expect(screen.getByRole('button', { name: 'a @a@m.example' })).toBeVisible();
  });

  it.each([
    ['@c@m.example', '@c@m.example'],
    ['Avatar of @b@m.example', '@b@m.example'],
    ['A @a@m.example', '@a@m.example'],
  ])('opens a profile from the button %s', (name, handle) => {
    show(seeded(THREE));
    fireEvent.click(screen.getByRole('button', { name: 'show all' }));

    fireEvent.click(screen.getByRole('button', { name }));

    expect(screen.getByRole('region', { name: 'windows' })).toHaveTextContent(handle);
  });

  it('marks the account a group of a multi-account feed came through', () => {
    const feed = { id: 'f1', name: 'main', sources: [A_HOME, B_HOME] };
    const items = THREE.map((one) => notificationItem(one, A_HOME));
    const id = feedWindowId('f1');
    const state = appReducer(feedState([feed]), {
      type: 'feed',
      windowId: id,
      items,
      cursors: {},
    });

    show(state, id);

    expect(screen.getByRole('note')).toHaveTextContent('→ @lain');
    expect(logText()).toContain('and 2 others');
  });

  it('shows every notification as its own IRC line', () => {
    show(seeded(THREE, LINE_SETTINGS));

    expect(screen.queryByRole('button', { name: 'show all' })).toBeNull();
    expect(screen.getAllByRole('button', { name: /^@[abc]@m\.example$/u })).toHaveLength(3);
  });
});
