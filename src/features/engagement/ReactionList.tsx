/**
 * The Reactions list of an engagement window (WFE-458): one section per emoji,
 * headed by the emoji and its count as a reaction chip draws them, over the
 * accounts that sent it.
 */

import type { JSX } from 'react';

import { EngagementLog } from './EngagementLog';
import styles from './EngagementWindow.module.css';
import { useEngagementReactions } from './useEngagement';
import type { ReactionAccounts } from '../../api/schemas/reactionAccounts';
import { bufferFor } from '../../state/selectors';
import { useAppState } from '../../state/StateContext';
import { ReactionChip } from '../../ui/ReactionChip';
import { useAccountRows } from '../../views/accountRows';

/** One emoji and who sent it. */
function ReactionSection(props: {
  readonly windowId: string;
  readonly reaction: ReactionAccounts;
}): JSX.Element {
  const { windowId, reaction } = props;
  const rows = useAccountRows(windowId, reaction.accounts);
  return (
    <section>
      <h3 className={styles['heading']}>
        <ReactionChip reaction={reaction} />
      </h3>
      {rows}
    </section>
  );
}

/** The reactions on the post {@link props.target}. */
export function ReactionList(props: {
  readonly windowId: string;
  readonly target: string;
  readonly title: string;
}): JSX.Element {
  const { windowId, target, title } = props;
  useEngagementReactions(windowId, target);
  const reactions = bufferFor(useAppState(), windowId).reactionAccounts;
  const sections = (reactions ?? []).map((reaction) => (
    <ReactionSection key={reaction.name} reaction={reaction} windowId={windowId} />
  ));
  return (
    <EngagementLog
      empty={reactions?.length === 0 ? 'features.engagement.no_reactions' : null}
      rows={sections}
      title={title}
      windowId={windowId}
    />
  );
}
