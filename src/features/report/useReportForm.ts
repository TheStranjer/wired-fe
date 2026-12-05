/**
 * The state of one open report dialog (decision 27): the boxes, the instance's
 * rules (none until they arrive, and none for a 404 or a failure), and the
 * send. A sent report prints one line into the window it was asked from. It
 * never mutes or blocks anyone.
 */

import { useEffect, useState } from 'react';

import { initialDraft, remoteDomain, reportOf } from './reportDraft';
import { sendReport } from './sendReport';
import { type InstanceRule, instanceRules } from '../../api/endpoints/reports';
import type { ApiSession } from '../../api/session';
import { t } from '../../i18n/translate';
import { printAction } from '../../state/appState';
import type { ReportRequest } from '../../state/report';
import { useAppDispatch } from '../../state/StateContext';
import type { ReportDraft } from '../../ui/reportTypes';

/** Where the send stands. */
type Phase = 'form' | 'sending' | 'sent';

/** What the dialog shows and may do. */
export type ReportForm = {
  readonly draft: ReportDraft;
  readonly change: (patch: Partial<ReportDraft>) => void;
  readonly rules: readonly InstanceRule[];
  readonly phase: Phase;
  readonly error: string | null;
  readonly send: () => void;
};

/** The rules of the session's instance, once they arrive. */
function useRules({ origin, token }: ApiSession): readonly InstanceRule[] {
  const [rules, setRules] = useState<readonly InstanceRule[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    void instanceRules({ origin, token }, controller.signal).then((answered) => {
      if (answered.ok) {
        setRules(answered.value);
      }
    });
    return () => {
      controller.abort();
    };
  }, [origin, token]);
  return rules;
}

/** The send of {@link draft}: where it stands, why it failed, and how to start it. */
function useSend(
  request: ReportRequest,
  session: ApiSession,
  { draft, rules }: Pick<ReportForm, 'draft' | 'rules'>,
): Pick<ReportForm, 'phase' | 'error' | 'send'> {
  const dispatch = useAppDispatch();
  const [phase, setPhase] = useState<Phase>('form');
  const [error, setError] = useState<string | null>(null);
  const run = async (): Promise<void> => {
    setPhase('sending');
    setError(null);
    const { account, windowId } = request;
    const posts = request.posts.filter((post) => draft.posts.has(post.status.uri));
    const remote = remoteDomain(account.acct, session.origin) !== null;
    const facts = { accountId: account.id, remote, hasRules: rules.length > 0 };
    const sent = await sendReport(session, posts, (statusIds) =>
      reportOf(draft, { ...facts, statusIds }),
    );
    if (!sent.ok) {
      setError(sent.error);
      setPhase('form');
      return;
    }
    const server = new URL(session.origin).host;
    dispatch(printAction(windowId, 'info', t('features.report.sent', { server })));
    setPhase('sent');
  };
  const send = (): void => {
    if (phase !== 'form') {
      return;
    }
    if (rules.length > 0 && draft.category === 'violation' && draft.ruleIds.size === 0) {
      setError(t('features.report.no_rule'));
      return;
    }
    void run();
  };
  return { phase, error, send };
}

/** The state of the dialog opened for {@link request}, reporting through {@link session}. */
export function useReportForm(request: ReportRequest, session: ApiSession): ReportForm {
  const [draft, setDraft] = useState(() => initialDraft(request));
  const rules = useRules(session);
  const sending = useSend(request, session, { draft, rules });
  const change = (patch: Partial<ReportDraft>): void => {
    setDraft((current) => ({ ...current, ...patch }));
  };
  return { draft, change, rules, ...sending };
}
