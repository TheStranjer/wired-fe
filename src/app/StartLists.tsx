/**
 * The start menu's second level for lists: back to the views, the lists window
 * and one row per list of the active account, each opening as a float like
 * every other row of the menu (`/float list <id>`). The lists are read when
 * the level opens.
 */
import { useEffect, useRef } from 'react';
import type { JSX } from 'react';

import type { PaneMenuEntry } from './paneMenu';
import styles from './StartMenu.module.css';
import { ViewList } from './ViewList';
import { useT } from '../i18n/I18nProvider';
import { useAppState } from '../state/StateContext';
import type { PostActionLine } from '../ui/postActionTypes';
import { useLists } from '../views/useLists';

/** A row that opens the view {@link view}. */
function viewRow(id: string, label: string, view: string): PaneMenuEntry {
  return { id, label, text: view, literal: false, pick: null, ask: null };
}

/** What the level runs and how it is left. */
type StartListsProps = {
  /** The element id the menu's button points at. */
  readonly id: string;
  readonly run: (line: PostActionLine) => void;
  readonly back: () => void;
};

/** The open level of lists: it takes focus on its first row as it opens. */
export function StartLists({ id, run, back }: StartListsProps): JSX.Element {
  const { activeAccountKey } = useAppState();
  const { lists, error } = useLists(activeAccountKey, true);
  const popupRef = useRef<HTMLDivElement | null>(null);
  const t = useT();
  useEffect(() => {
    popupRef.current?.querySelector('button')?.focus();
  }, []);
  const entries: readonly PaneMenuEntry[] = [
    { ...viewRow('back', t('app.start_back'), ''), open: back },
    viewRow('manage', t('app.start_manage_lists'), 'lists'),
    ...(lists ?? []).map((list) => viewRow(`list:${list.id}`, list.title, `list ${list.id}`)),
  ];
  return (
    <div className={styles['popup']} id={id} ref={popupRef}>
      <ViewList command="float" entries={entries} label={t('app.start_lists_label')} run={run} />
      {error === null ? null : <p role="alert">{error}</p>}
    </div>
  );
}
