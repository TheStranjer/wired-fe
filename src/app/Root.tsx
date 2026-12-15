/**
 * The shell wired to real state (AGENTS.md "Windows, like IRC buffers"): every
 * region is drawn from the app state the AppStateProvider above holds. The
 * header (./AppHeader) names the active account; every pane's title bar
 * carries its window's title, account and topic (./DesktopView); who is in a
 * window is the `people` window kind (src/features/people); the window list, the active
 * account, the clock and the hotkey mode fill the status line; the command
 * line (./CommandLine) hands every typed or chord-bound line to the
 * dispatcher (decision 6), which runs a command or posts through the window's
 * kind. The kinds and the registry load once when this module loads; a failed
 * load prints its reason into the status window on mount, beside the startup
 * run that boots there. The streaming connections (WFE-121) are opened by
 * ../views/useStreams. The ./use* hooks mounted below own every flow past
 * these five regions, WFE-134's tab title (./useDocumentTitle) and the hash
 * routes (./useHashRoute, decision 4) among them.
 */

import { useEffect } from 'react';
import type { JSX } from 'react';

import { AppHeader } from './AppHeader';
import { CommandLine } from './CommandLine';
import { CommandTray } from './CommandTray';
import { deskSource } from './deskSource';
import { DesktopView } from './DesktopView';
import { KINDS } from './loadedKinds';
import { MediaReviewHost } from './MediaReviewHost';
import { appRegistry } from './registry';
import { Shell } from './Shell';
import { StartMenu } from './StartMenu';
import { StatusBar } from './StatusBar';
import { appStores } from './stores';
import { UndrawnCatchUps } from './UndrawnCatchUps';
import { useAttachments } from './useAttachments';
import { useCatchUpSignals } from './useCatchUpSignals';
import { useConnectedConsent } from './useConnectedConsent';
import { useDefaultTimeline } from './useDefaultTimeline';
import { useDeskPersistence } from './useDeskPersistence';
import { useDeskSync } from './useDeskSync';
import { useDocumentTitle } from './useDocumentTitle';
import { useDropAndPaste } from './useDropAndPaste';
import { useHashRoute } from './useHashRoute';
import { useLineRestoreApi } from './useLineRestoreApi';
import { useLineRunnerApi } from './useLineRunnerApi';
import { usePostActionsApi } from './usePostActionsApi';
import { useRedetect } from './useRedetect';
import { useRouteOverlays } from './useRouteOverlays';
import { useSettingsPersistence } from './useSettingsPersistence';
import { useShellModals } from './useShellModals';
import { useStartup } from './useStartup';
import { useTabAttention } from './useTabAttention';
import { useBodyFont, useTheme } from './useTheme';
import { useT } from '../i18n/I18nProvider';
import { usePendingKeys } from '../keys/useGlobalKeys';
import type { Result } from '../lib/result';
import { type AppState, printAction } from '../state/appState';
import { useAppDispatch, useAppState } from '../state/StateContext';
import { LineRunnerProvider } from '../views/LineRunnerContext';
import { PostActionsProvider } from '../views/PostActionsContext';
import { useComposerDrafts } from '../views/useComposerDrafts';
import { useFilters } from '../views/useFilters';
import { usePostLanguagePreferences } from '../views/usePostLanguagePreferences';
import { useStreams } from '../views/useStreams';
import { STATUS_WINDOW_ID } from '../windows/model';

/** The one load of the command registry every mount shares. */
const REGISTRY = appRegistry();

/** Why {@link loaded} could not be loaded, or null when it could. */
function failure<E>(loaded: Result<unknown, E>): E | null {
  return loaded.ok ? null : loaded.error;
}

/** Mirrors settings and window state out to storage, the theme and the tab title. */
function useStateMirrors(state: AppState, ready: boolean): void {
  useSettingsPersistence(state.settings, appStores().settings);
  // A signed-out desk is never saved: the status-only desk would be restored after login and hide the stream.
  useDeskPersistence(state, deskSource(), ready && state.accounts.length > 0);
  useDeskSync(ready);
  useTheme(state.settings.theme, state.settings.effects);
  useBodyFont(state.settings.bodyFont);
  useDocumentTitle(state.windows);
}

/** Print why the kinds or the registry could not load into the status window, once on mount. */
function useLoadFailures(): void {
  const dispatch = useAppDispatch();
  useEffect(() => {
    for (const reason of [failure(KINDS), failure(REGISTRY)]) {
      if (reason !== null) {
        dispatch(printAction(STATUS_WINDOW_ID, 'error', reason));
      }
    }
  }, [dispatch]);
}

/** Mirrors the state out, watches the tab, keeps drafts, streams, capabilities, filters, posting languages and Connected consent, opens the default timeline, and catches windows up. */
function useBackgroundWork(state: AppState, ready: boolean): void {
  useStateMirrors(state, ready);
  useTabAttention();
  useComposerDrafts();
  useStreams();
  useRedetect(ready);
  useFilters(ready, appStores().profiles);
  usePostLanguagePreferences(ready);
  useConnectedConsent(ready);
  useDefaultTimeline();
  useCatchUpSignals();
}

/** The shell regions, filled from the app state above it. */
export function Root(): JSX.Element {
  const state = useAppState();
  const attachments = useAttachments();
  const drop = useDropAndPaste(attachments);
  const pendingKeys = usePendingKeys(state.mode);
  const ready = useStartup();
  useHashRoute(ready);
  const overlays = useRouteOverlays(ready);
  const restorer = useLineRestoreApi();
  const modals = useShellModals(overlays.open, restorer.restore);
  useBackgroundWork(state, ready);
  const postActions = usePostActionsApi();
  const lineRunner = useLineRunnerApi();
  const t = useT();

  useLoadFailures();

  return (
    <MediaReviewHost>
      <PostActionsProvider actions={postActions.actions}>
        <LineRunnerProvider runner={lineRunner.runner}>
          <Shell
            header={<AppHeader />}
            scrollback={<DesktopView />}
            scrollbackLabel={t('app.desktop_label', { number: state.layout.active + 1 })}
            start={<StartMenu />}
            statusLine={<StatusBar attachments={attachments} pendingKeys={pendingKeys.prefix} />}
            tray={<CommandTray attachments={attachments} />}
            input={
              <CommandLine
                attachments={attachments}
                pendingKeys={pendingKeys}
                registerRunner={postActions.register}
                registerLineRunner={lineRunner.register}
                registerRestorer={restorer.register}
              />
            }
          />
          {overlays.elements}
          {modals}
          {drop}
          {attachments.input}
          <UndrawnCatchUps />
        </LineRunnerProvider>
      </PostActionsProvider>
    </MediaReviewHost>
  );
}
