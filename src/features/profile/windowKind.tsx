/**
 * The `profile` window kind (AGENTS.md "Windows, like IRC buffers", WFE-106):
 * one account, seen as the window's own account sees it — the whois block
 * (src/ui/WhoisBlock) above the scrollback of the account's posts, paged from
 * the account statuses endpoint through the shared loader
 * (src/views/TimelineWindow). The block's data arrives from ./useProfile; the
 * log region and the topic line name the account `@<acct>`, the way the
 * window was opened (src/state/profileWindow, src/commands/defs/whois).
 * Plain text typed here posts as the window's account, not into the profile's
 * posts (src/state/postAsWindowAccount): a `posted as @handle` line confirms it.
 * A target that is a Matrix user id (`@user:server`, WFE-379) is a Matrix whois
 * instead (./MatrixWhois).
 */

import type { JSX } from 'react';

import { MatrixWhois } from './MatrixWhois';
import { useProfile } from './useProfile';
import { accountStatuses } from '../../api/endpoints/accountRead';
import { useT } from '../../i18n/I18nProvider';
import { whoisTargetOf } from '../../state/matrixWhois';
import { postAsWindowAccount } from '../../state/postAsWindowAccount';
import { useAppState } from '../../state/StateContext';
import type { WindowKindDefinition } from '../../state/windowKind';
import { WhoisBlock } from '../../ui/WhoisBlock';
import { TimelineWindow } from '../../views/TimelineWindow';
import type { FetchPage } from '../../views/useTimeline';

/** The profile window of a fedi account: its whois block above its post timeline. */
function FediProfile({ windowId }: { readonly windowId: string }): JSX.Element {
  const state = useAppState();
  const win = state.windows.windows.find((candidate) => candidate.id === windowId);
  const target = win?.ref.target ?? '';
  const whois = useProfile(windowId);
  const logLabel = useT()('features.profile.log_label');
  const fetchPage: FetchPage = async (session, page, signal) =>
    await accountStatuses(session, target, page === undefined ? {} : { page }, signal);
  return (
    <>
      {whois === null ? undefined : <WhoisBlock {...whois} />}
      <TimelineWindow fetchPage={fetchPage} label={win?.title ?? logLabel} windowId={windowId} />
    </>
  );
}

/** The profile window: a Matrix user's whois when its target is a Matrix user id (WFE-379), else a fedi account's profile. */
function ProfileWindow({ windowId }: { readonly windowId: string }): JSX.Element {
  const whois = whoisTargetOf(useAppState(), windowId);
  return whois === null ? (
    <FediProfile windowId={windowId} />
  ) : (
    <MatrixWhois target={whois} windowId={windowId} />
  );
}

/** The self-registered definition src/app/windowKinds.ts collects. */
export const windowKind: WindowKindDefinition = {
  kind: 'profile',
  topic: (window) => window.title,
  Component: ProfileWindow,
  onPost: postAsWindowAccount,
};
