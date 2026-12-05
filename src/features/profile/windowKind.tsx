/**
 * The `profile` window kind (AGENTS.md "Windows, like IRC buffers", WFE-106):
 * one account, seen as the window's own account sees it — the whois block
 * (src/ui/WhoisBlock) above the scrollback of the account's posts, paged from
 * the account statuses endpoint through the shared loader
 * (src/views/TimelineWindow). The block's data arrives from ./useProfile; the
 * log region and the topic line name the account `@<acct>`, the way the
 * window was opened (src/state/profileWindow, src/commands/defs/whois).
 * The block's follow counts run `/followers` and `/following` for the
 * account, and where the instance has scrobbles its `listens` button runs
 * `/listens` (decision 23). For an account the viewer follows, an "Add to
 * list…" menu (./AddToList) sits under the block. Plain text typed here posts
 * as the window's account, not into the profile's posts
 * (src/state/postAsWindowAccount): a `posted as @handle` line confirms it. The
 * viewer's own profile adds an Edit profile button (./useEditOwnProfile).
 */

import type { JSX } from 'react';

import { ProfileLists } from './AddToList';
import { useEditOwnProfile } from './useEditOwnProfile';
import { useProfile } from './useProfile';
import { accountStatuses } from '../../api/endpoints/accountRead';
import { useT } from '../../i18n/I18nProvider';
import { postAsWindowAccount } from '../../state/postAsWindowAccount';
import { displayFor, sessionHasFeature, windowAccountKey } from '../../state/selectors';
import { useAppState } from '../../state/StateContext';
import type { WindowKindDefinition } from '../../state/windowKind';
import { WhoisBlock } from '../../ui/WhoisBlock';
import { usePostActions } from '../../views/PostActionsContext';
import { TimelineWindow } from '../../views/TimelineWindow';
import type { FetchPage } from '../../views/useTimeline';

/** The profile window: its account's whois block above its post timeline. */
function ProfileWindow({ windowId }: { readonly windowId: string }): JSX.Element {
  const state = useAppState();
  const win = state.windows.windows.find((candidate) => candidate.id === windowId);
  const target = win?.ref.target ?? '';
  const whois = useProfile(windowId);
  const { run } = usePostActions();
  const card = displayFor(state, windowId).density === 'cards';
  const onEdit = useEditOwnProfile(windowId);
  const logLabel = useT()('features.profile.log_label');
  const hasListens = sessionHasFeature(state, windowAccountKey(state, windowId), 'scrobbles');
  const fetchPage: FetchPage = async (session, page, signal) =>
    await accountStatuses(session, target, page === undefined ? {} : { page }, signal);
  return (
    <>
      {whois === null ? undefined : (
        <WhoisBlock
          {...whois}
          card={card}
          onEdit={onEdit}
          onShowList={(which) => {
            run({ line: `/${which} @${whois.handle}`, prefill: false });
          }}
          onShowListens={
            hasListens
              ? () => {
                  run({ line: `/listens @${whois.handle}`, prefill: false });
                }
              : undefined
          }
        />
      )}
      <ProfileLists whois={whois} windowId={windowId} />
      <TimelineWindow fetchPage={fetchPage} label={win?.title ?? logLabel} windowId={windowId} />
    </>
  );
}

/** The self-registered definition src/app/windowKinds.ts collects. */
export const windowKind: WindowKindDefinition = {
  kind: 'profile',
  topic: (window) => window.title,
  Component: ProfileWindow,
  onPost: postAsWindowAccount,
};
