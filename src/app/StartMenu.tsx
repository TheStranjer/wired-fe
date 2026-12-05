/**
 * The start menu (WFE-299, decisions 6, 12 and 13): the `[≡ wired]` button at
 * the left of the status line and the list of views it opens, the one place
 * that opens a view as a float. The list is the shared ./ViewList with the
 * command `float`, so a row runs `/float <view>` and a row that asks opens
 * the pane menus' dialog. Whether it is open lives in the app state, so
 * `/start`, its hotkeys and a click on the button all open the same menu; Esc
 * closes it and gives focus back to the button, as does a click outside it.
 * While the posting account's instance takes listens, `Scrobble` runs
 * `/scrobble --in float` (./launcherEntries).
 * While the focused window's account keeps a home marker, `Go to reading place`
 * runs `/place go` (decision 22).
 * While someone is signed in, `Edit profile` runs `/profile edit --in float`.
 * A `Lists` row swaps the views for the active account's lists (./StartLists).
 * Its last row, `Language…` (WFE-310), runs `/lang --pick`, which swaps the
 * views for the list of interface languages (./LanguageList, the
 * `languageMenu` flag of the app state) until a language is chosen, whose
 * row runs `/lang <code>`. The `/lang` hotkeys open the same list.
 */
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { JSX } from 'react';

import { LanguageList } from './LanguageList';
import { placeEntries, scrobbleEntries, startMenuEntries } from './launcherEntries';
import { paneMenuEntries } from './paneMenu';
import type { PaneMenuEntry } from './paneMenu';
import { StartLists } from './StartLists';
import styles from './StartMenu.module.css';
import { useAvailableRegistry } from './useAvailableRegistry';
import { useStartDismiss } from './useStartDismiss';
import { ViewList } from './ViewList';
import { useT } from '../i18n/I18nProvider';
import { useAppDispatch, useAppState } from '../state/StateContext';
import type { PostActionLine } from '../ui/postActionTypes';
import { usePostActions } from '../views/PostActionsContext';

/** The row that opens the list of languages: it runs `/lang --pick`, as the hotkeys do. */
function languageEntry(label: string): PaneMenuEntry {
  return {
    id: 'language',
    label,
    text: '/lang --pick',
    literal: true,
    pick: null,
    ask: null,
  };
}

/** The row that edits the signed-in profile, as a float like the views; none while signed out. */
function profileEntries(signedIn: boolean, label: string): readonly PaneMenuEntry[] {
  const text = '/profile edit --in float';
  return signedIn ? [{ id: 'editProfile', label, text, literal: true, pick: null, ask: null }] : [];
}

/** The way to close both lists of the menu. */
function useClose(): () => void {
  const dispatch = useAppDispatch();
  return () => {
    dispatch({ type: 'startMenu', open: false });
    dispatch({ type: 'languageMenu', open: false });
  };
}

/** The row that swaps the views for the lists: it opens a level, running nothing. */
function listsEntry(label: string, open: () => void): PaneMenuEntry {
  return { id: 'lists', label, text: '', literal: true, pick: null, ask: null, open };
}

/** The open list of views, id `id`: it takes focus on its first row as it opens. */
function StartViews(props: {
  readonly id: string;
  readonly run: (line: PostActionLine) => void;
  readonly showLists: (shown: boolean) => void;
}): JSX.Element {
  const { showLists } = props;
  const registry = useAvailableRegistry();
  const state = useAppState();
  const { settings, accounts } = state;
  const popupRef = useRef<HTMLDivElement | null>(null);
  const t = useT();
  const entries = useMemo(
    () => [
      ...startMenuEntries(paneMenuEntries(registry, settings.feeds, t)),
      ...scrobbleEntries(state, registry, t('app.menu_scrobble')),
      ...placeEntries(state, t('app.menu_place')),
      ...profileEntries(accounts.length > 0, t('app.menu_edit_profile')),
      listsEntry(t('app.start_lists'), () => {
        showLists(true);
      }),
      languageEntry(t('app.language_row')),
    ],
    [state, registry, settings.feeds, accounts.length, showLists, t],
  );
  useEffect(() => {
    popupRef.current?.querySelector('button')?.focus();
  }, []);
  return (
    <div className={styles['popup']} id={props.id} ref={popupRef}>
      <ViewList
        command="float"
        entries={entries}
        label={t('app.open_view_float')}
        run={props.run}
      />
    </div>
  );
}

/** The open menu: the views, or the lists one level down; a chosen row closes it and runs its line. */
function StartPopup(props: { readonly id: string; readonly close: () => void }): JSX.Element {
  const { run } = usePostActions();
  const [lists, setLists] = useState(false);
  const choose = (line: PostActionLine): void => {
    props.close();
    run(line);
  };
  return lists ? (
    <StartLists
      back={() => {
        setLists(false);
      }}
      id={props.id}
      run={choose}
    />
  ) : (
    <StartViews id={props.id} run={choose} showLists={setLists} />
  );
}

/** The open list of languages, id `id`: it takes focus on its first row as it opens, and a chosen row closes the menu and runs `/lang`. */
function LanguagePopup(props: { readonly id: string; readonly close: () => void }): JSX.Element {
  const { run } = usePostActions();
  const popupRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    popupRef.current?.querySelector('button')?.focus();
  }, []);
  return (
    <div className={styles['popup']} id={props.id} ref={popupRef}>
      <LanguageList
        run={(line) => {
          props.close();
          run(line);
        }}
      />
    </div>
  );
}

/** The start menu: its button, and its list of views (or of languages) while it is open. */
export function StartMenu(): JSX.Element {
  const { startMenu, languageMenu } = useAppState();
  const t = useT();
  const close = useClose();
  const dispatch = useAppDispatch();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const menuId = useId();
  const open = startMenu || languageMenu;
  useStartDismiss({ open, rootRef, buttonRef, close });
  return (
    <div className={styles['root']} ref={rootRef}>
      <button
        aria-controls={open ? menuId : undefined}
        aria-expanded={open}
        aria-label={t('app.start_menu_label')}
        className={styles['button']}
        onClick={() => {
          if (open) {
            close();
          } else {
            dispatch({ type: 'startMenu', open: true });
          }
        }}
        ref={buttonRef}
        type="button"
      >
        [≡ wired]
      </button>
      {languageMenu ? <LanguagePopup id={menuId} close={close} /> : null}
      {startMenu && !languageMenu ? <StartPopup id={menuId} close={close} /> : null}
    </div>
  );
}
