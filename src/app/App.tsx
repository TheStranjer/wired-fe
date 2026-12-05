/**
 * Root component: the visually hidden page heading, and the shell wired to
 * real state — <Root /> over the one application store (src/state) and the
 * token refresher that lets it recover from an expired token, and the shelf
 * unsent drafts are kept on (WFE-465), local to this browser.
 */
import { useState } from 'react';
import type { JSX } from 'react';

import styles from './App.module.css';
import { appRefresher } from './appRefresher';
import { LocaleSetting } from './LocaleSetting';
import { Root } from './Root';
import { I18nProvider } from '../i18n/I18nProvider';
import { RefresherProvider } from '../state/RefreshContext';
import { AppStateProvider } from '../state/StateContext';
import { createDraftShelf } from '../storage/draftShelf';
import { createStore } from '../storage/store';
import { DraftShelfProvider } from '../views/DraftShelfContext';

/** The whole application: the heading and the live shell below it. */
export function App(): JSX.Element {
  const [refresher] = useState(appRefresher);
  const [drafts] = useState(() => createDraftShelf(createStore('drafts')));
  return (
    <I18nProvider>
      <h1 className={styles['visuallyHidden']}>WIRED</h1>
      <AppStateProvider>
        <LocaleSetting />
        <RefresherProvider refresher={refresher}>
          <DraftShelfProvider shelf={drafts}>
            <Root />
          </DraftShelfProvider>
        </RefresherProvider>
      </AppStateProvider>
    </I18nProvider>
  );
}
