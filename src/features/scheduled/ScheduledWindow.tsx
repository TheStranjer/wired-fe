/**
 * The scheduled window's content (decision 25): the account's scheduled posts,
 * soonest first and numbered, over the window's client messages.
 */

import type { JSX } from 'react';

import styles from './Scheduled.module.css';
import { ScheduledRow } from './ScheduledRow';
import { useScheduled } from './useScheduled';
import { useT } from '../../i18n/I18nProvider';
import { accountByKey, bufferFor } from '../../state/selectors';
import { useAppState } from '../../state/StateContext';
import { BufferView } from '../../views/BufferView';

/** The scheduled window {@link windowId}. */
export function ScheduledWindow({ windowId }: { readonly windowId: string }): JSX.Element {
  const state = useAppState();
  const t = useT();
  const win = state.windows.windows.find((candidate) => candidate.id === windowId);
  const accountKey = win?.ref.accountKey ?? null;
  const handle = accountByKey(state, accountKey)?.handle ?? '';
  useScheduled(windowId, accountKey);
  const items = bufferFor(state, windowId).scheduled;
  const label = win?.title ?? t('features.scheduled.log_label');
  return (
    <div className={styles['window']}>
      {items?.length === 0 ? (
        <p className={styles['dim']}>{t('features.scheduled.empty')}</p>
      ) : null}
      <ol aria-label={t('features.scheduled.log_label')} className={styles['list']}>
        {items?.map((item, index) => (
          <ScheduledRow handle={handle} item={item} key={item.id} number={index + 1} />
        ))}
      </ol>
      <div className={styles['messages']}>
        <BufferView label={label} windowId={windowId} />
      </div>
    </div>
  );
}
