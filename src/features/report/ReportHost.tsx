/**
 * The report flow on screen (decision 26): the dialog for the open request,
 * then, once sent, the offer to mute or block. Its buttons run the ordinary
 * `/mute` and `/block` lines (decision 6), as the reporting account: through
 * `/as` when that is not the account the active window acts as.
 */

import { useState } from 'react';
import type { JSX } from 'react';

import { postOptions, remoteDomain } from './reportDraft';
import { useReportForm } from './useReportForm';
import { fullHandle } from '../../accounts/handle';
import type { ApiSession } from '../../api/session';
import { useT } from '../../i18n/I18nProvider';
import type { ReportRequest } from '../../state/report';
import { accountByKey, windowAccountKey } from '../../state/selectors';
import { useAppState } from '../../state/StateContext';
import { ReportDialog } from '../../ui/ReportDialog';
import { ReportFollowUp } from '../../ui/ReportFollowUp';
import { useLineRunner } from '../../views/LineRunnerContext';
import { activeWindow } from '../../windows/model';

/** Props of {@link ReportHost}. */
export type ReportHostProps = {
  readonly request: ReportRequest;
  /** The reporting account's connection. */
  readonly session: ApiSession;
  readonly onClose: () => void;
};

/** The offer to mute or block {@link handle}, running the line as the reporter. */
function Offer(props: ReportHostProps & { readonly handle: string }): JSX.Element {
  const { request, handle, onClose } = props;
  const state = useAppState();
  const run = useLineRunner();
  const [error, setError] = useState<string | null>(null);
  const acting = windowAccountKey(state, activeWindow(state.windows).id);
  const reporter = accountByKey(state, request.accountKey);
  const as = reporter === null || request.accountKey === acting ? '' : `/as ${reporter.handle} `;
  const choose = async (command: 'mute' | 'block'): Promise<void> => {
    const outcome = await run([`${as}/${command} @${handle}`]);
    if (outcome.ok) {
      onClose();
      return;
    }
    setError(outcome.message);
  };
  return (
    <ReportFollowUp
      error={error}
      handle={handle}
      onBlock={() => {
        void choose('block');
      }}
      onClose={onClose}
      onMute={() => {
        void choose('mute');
      }}
    />
  );
}

/** The dialog for {@link ReportHostProps.request}, then the offer. */
export function ReportHost(props: ReportHostProps): JSX.Element {
  const { request, session, onClose } = props;
  const t = useT();
  const form = useReportForm(request, session);
  const handle = fullHandle(request.account, session.origin);
  if (form.phase === 'sent') {
    return <Offer {...props} handle={handle} />;
  }
  return (
    <ReportDialog
      draft={form.draft}
      error={form.error}
      handle={handle}
      onCancel={onClose}
      onChange={form.change}
      onSend={form.send}
      posts={postOptions(request.posts, t('features.report.no_text'))}
      remoteDomain={remoteDomain(request.account.acct, session.origin)}
      rules={form.rules}
      sending={form.phase === 'sending'}
    />
  );
}
