/**
 * The drafts window's content (WFE-465): the window account's unsent drafts,
 * newest first (./DraftRow), following the shelf as boxes close and send.
 * Open goes back to the draft's box (./openDraft) and a refusal shows under
 * the list; Discard deletes the draft.
 */

import { type JSX, type MouseEvent, useEffect, useState } from 'react';

import { DraftRow } from './DraftRow';
import styles from './DraftsWindow.module.css';
import { openDraft } from './openDraft';
import { useT } from '../../i18n/I18nProvider';
import type { SavedDraft } from '../../state/drafts';
import { useRefreshDeps } from '../../state/RefreshContext';
import { useAppDispatch, useAppState } from '../../state/StateContext';
import { useShownDrafts } from '../../views/DraftShelfContext';

/** How often the ages are recounted. */
const TICK_MS = 60_000;

/** The current time, moving once a minute. */
function useMinute(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, TICK_MS);
    return () => {
      clearInterval(timer);
    };
  }, []);
  return now;
}

/** The way to open a row's box, and what the last attempt refused with. */
function useOpenDraft(accountKey: string): {
  readonly error: string | null;
  readonly open: (draft: SavedDraft, click: MouseEvent) => void;
} {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const refresh = useRefreshDeps();
  const [error, setError] = useState<string | null>(null);
  return {
    error,
    open: (draft, click) => {
      const deps = { state, dispatch, refresh, accountKey };
      void openDraft(deps, draft, click).then(setError);
    },
  };
}

/** The rows of {@link accountKey}'s drafts, or that there are none. */
function Drafts({ accountKey }: { readonly accountKey: string }): JSX.Element {
  const shelf = useShownDrafts();
  const drafts = shelf.list(accountKey);
  const now = useMinute();
  const { error, open } = useOpenDraft(accountKey);
  const t = useT();
  return (
    <div className={styles['window']}>
      {drafts.length === 0 ? (
        <p className={styles['notice']}>{t('features.drafts.empty')}</p>
      ) : (
        <ul aria-label={t('features.drafts.list_label')} className={styles['list']}>
          {drafts.map((draft) => (
            <DraftRow
              draft={draft}
              key={draft.context}
              now={now}
              onDiscard={() => {
                shelf.remove(accountKey, draft.context);
              }}
              onOpen={(click) => {
                open(draft, click);
              }}
            />
          ))}
        </ul>
      )}
      {error === null ? null : (
        <p aria-live="polite" className={styles['error']}>
          {error}
        </p>
      )}
    </div>
  );
}

/** The drafts window {@link windowId}: nothing when the window has no account. */
export function DraftsWindow({ windowId }: { readonly windowId: string }): JSX.Element | null {
  const win = useAppState().windows.windows.find((candidate) => candidate.id === windowId);
  const accountKey = win?.ref.accountKey ?? null;
  return accountKey === null ? null : <Drafts accountKey={accountKey} key={accountKey} />;
}
