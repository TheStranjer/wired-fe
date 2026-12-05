/**
 * The answer to one follow request, as notifications and the requests window
 * show it: Accept and Reject buttons while it is unanswered, a dim `accepted`
 * or `rejected` afterwards. A button runs the command line its command would
 * (decision 6), which prints the failure when there is one.
 */
import type { JSX } from 'react';

import styles from './FollowRequestButtons.module.css';
import { usePostActions } from './PostActionsContext';
import { useT } from '../i18n/I18nProvider';
import { followOutcome } from '../state/followRequests';
import { useAppState } from '../state/StateContext';

/** Props of {@link FollowRequestButtons}. */
export type FollowRequestButtonsProps = {
  /** The account that was asked. */
  readonly accountKey: string | null;
  /** The id of the account asking. */
  readonly accountId: string;
  /** The asking account's `acct`, for the buttons' names. */
  readonly acct: string;
  /** What names the request after `/accept` and `/reject`: a label or `@handle`. */
  readonly target: string;
};

/** The two buttons, or the outcome. */
export function FollowRequestButtons(props: FollowRequestButtonsProps): JSX.Element {
  const { accountKey, accountId, acct, target } = props;
  const outcome = followOutcome(useAppState(), accountKey, accountId);
  const { run } = usePostActions();
  const t = useT();
  if (outcome !== null) {
    return <p className={styles['outcome']}>{t(`views.follow_request.${outcome}`)}</p>;
  }
  return (
    <div className={styles['buttons']}>
      <button
        aria-label={t('views.follow_request.accept_name', { acct })}
        className={styles['button']}
        onClick={() => {
          run({ line: `/accept ${target}`, prefill: false });
        }}
        type="button"
      >
        {t('views.follow_request.accept')}
      </button>
      <button
        aria-label={t('views.follow_request.reject_name', { acct })}
        className={styles['button']}
        onClick={() => {
          run({ line: `/reject ${target}`, prefill: false });
        }}
        type="button"
      >
        {t('views.follow_request.reject')}
      </button>
    </div>
  );
}
