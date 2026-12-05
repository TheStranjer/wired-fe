/**
 * Root component: the visually hidden page heading, and the shell wired to
 * real state — <Root /> over the one application store (src/state), the
 * token refresher that lets it recover from an expired token, and the reading
 * places (decision 22).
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
import { createPlaceStore } from '../storage/readingPlaces';
import { ReadingPlacesProvider } from '../views/ReadingPlaces';

/** The whole application: the heading and the live shell below it. */
export function App(): JSX.Element {
  const [refresher] = useState(appRefresher);
  const [places] = useState(() => createPlaceStore());
  return (
    <I18nProvider>
      <h1 className={styles['visuallyHidden']}>WIRED</h1>
      <AppStateProvider>
        <LocaleSetting />
        <RefresherProvider refresher={refresher}>
          <ReadingPlacesProvider profiles={appStores().profiles} store={places}>
            <Root />
          </ReadingPlacesProvider>
        </RefresherProvider>
      </AppStateProvider>
    </I18nProvider>
  );
}
