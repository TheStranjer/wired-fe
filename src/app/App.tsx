/**
 * Root component: the visually hidden page heading, and the shell wired to
 * real state — <Root /> over the one application store (src/state), the
 * token refresher that lets it recover from an expired token, the shelf
 * unsent drafts are kept on (WFE-465), local to this browser, the reading
 * places (decision 22) and the cache of authors' latest listens (decision 23).
 */
import { useState } from 'react';
import type { JSX } from 'react';

import styles from './App.module.css';
import { appRefresher } from './appRefresher';
import { LocaleSetting } from './LocaleSetting';
import { Root } from './Root';
import { appStores } from './stores';
import { I18nProvider } from '../i18n/I18nProvider';
import { RefresherProvider } from '../state/RefreshContext';
import { AppStateProvider } from '../state/StateContext';
import { createDraftShelf } from '../storage/draftShelf';
import { createPlaceStore } from '../storage/readingPlaces';
import { createStore } from '../storage/store';
import { DraftShelfProvider } from '../views/DraftShelfContext';
import { LatestListensProvider } from '../views/LatestListensContext';
import { ReadingPlacesProvider } from '../views/ReadingPlaces';

/** The whole application: the heading and the live shell below it. */
export function App(): JSX.Element {
  const [refresher] = useState(appRefresher);
  const [drafts] = useState(() => createDraftShelf(createStore('drafts')));
  const [places] = useState(() => createPlaceStore());
  return (
    <I18nProvider>
      <h1 className={styles['visuallyHidden']}>WIRED</h1>
      <AppStateProvider>
        <LocaleSetting />
        <RefresherProvider refresher={refresher}>
          <DraftShelfProvider shelf={drafts}>
            <ReadingPlacesProvider profiles={appStores().profiles} store={places}>
              <LatestListensProvider storage={appStores().profiles}>
                <Root />
              </LatestListensProvider>
            </ReadingPlacesProvider>
          </DraftShelfProvider>
        </RefresherProvider>
      </AppStateProvider>
    </I18nProvider>
  );
}
