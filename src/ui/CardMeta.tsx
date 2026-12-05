/**
 * The metadata line of a post card (decision 15, WFE-458): the audience,
 * reactions and edit mark, and the tallies that open something when pressed:
 * replies the thread, boosts, favourites and reactions who engaged (`/who`).
 * A tally with no command line is left to the action bar's count. The viewer's
 * own marks are the action bar's pressed buttons, so none show here.
 */
import type { JSX } from 'react';

import type { PostActionLines } from './postActionTypes';
import type { PostCardProps } from './postCardTypes';
import { PostMeta } from './PostMeta';
import type { TallyActions, TallyTarget } from './TallyToken';

/** No marks of the viewer's own: the action bar's pressed buttons show them. */
const NO_MARKS = { boosted: false, favourited: false, bookmarked: false };

/** The command line each kind of tally runs, by its line key. */
const TALLY_LINES: readonly (readonly [TallyTarget, string])[] = [
  ['replies', 'thread'],
  ['boosts', 'whoBoosts'],
  ['favourites', 'whoFavs'],
  ['reactions', 'whoReactions'],
];

/** What a press on each tally does, for the lines the card has. */
function tallyActions(lines: PostActionLines, onAction: PostCardProps['onAction']): TallyActions {
  const actions: Partial<Record<TallyTarget, () => void>> = {};
  for (const [target, key] of TALLY_LINES) {
    const line = lines[key];
    if (line !== undefined) {
      actions[target] = () => {
        onAction(line);
      };
    }
  }
  return actions;
}

/** The metadata line of one card. */
export function CardMeta(props: PostCardProps): JSX.Element {
  const { counts } = props;
  const actions = tallyActions(props.actionLines, props.onAction);
  return (
    <PostMeta
      actions={actions}
      card
      counts={{
        replies: actions.replies === undefined ? 0 : counts.replies,
        boosts: actions.boosts === undefined ? 0 : counts.boosts,
        favourites: actions.favourites === undefined ? 0 : counts.favourites,
      }}
      edited={props.edited}
      mine={NO_MARKS}
      reactions={props.reactions}
      visibility={props.visibility}
    />
  );
}
