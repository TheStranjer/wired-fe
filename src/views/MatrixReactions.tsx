/**
 * The reactions under a Matrix room line (WFE-386): one chip per emoji, the
 * fedi reaction chip (../ui/ReactionChip) inside a toggle button, so a click
 * sends the reader's reaction or takes it back; and the `☺` button that opens
 * the emoji picker (../ui/ReactButton), which runs `/react <label> <emoji>`
 * through the one line runner like a card's does. Nothing here talks to the
 * homeserver: a click is handed to {@link MatrixReactionsProps.onReact}.
 */
import type { JSX } from 'react';

import styles from './MatrixReactions.module.css';
import { usePostActions } from './PostActionsContext';
import { usePostPicker } from './usePostPicker';
import { useT } from '../i18n/I18nProvider';
import type { MatrixLine } from '../matrix/lines/types';
import type { MatrixReaction } from '../state/matrixReactions';
import type { Density } from '../state/settings';
import { ReactButton } from '../ui/ReactButton';
import { ReactionChip, type PostReaction } from '../ui/ReactionChip';

/** The chip of a clicked reaction: the emoji {@link key} on message {@link eventId}, and the reader's own reaction event for it. */
export type ClickedReaction = {
  readonly eventId: string;
  readonly key: string;
  readonly ownEventId: string | null;
};

/** Props of {@link MatrixReactions}. */
export type MatrixReactionsProps = {
  readonly line: MatrixLine;
  /** The line's short label, `a3`; none while the window has not labelled it. */
  readonly label: string | undefined;
  readonly density: Density;
  /** Called with the chip clicked. */
  readonly onReact: (clicked: ClickedReaction) => void;
};

/** {@link reaction} as the fedi chip draws it: a Unicode emoji, the viewer's own marked. */
function chipOf(reaction: MatrixReaction): PostReaction {
  return {
    name: reaction.key,
    count: reaction.count,
    me: reaction.ownEventId !== null,
    url: null,
  };
}

/** The `☺` button of the line labelled {@link label}; it shows only where the registry has `/react`. */
function AddButton(props: {
  readonly label: string;
  readonly reactions: readonly PostReaction[];
}): JSX.Element {
  const { label, reactions } = props;
  const actions = usePostActions();
  const picker = usePostPicker(null, label, actions.run);
  return (
    <ReactButton
      label={label}
      line={actions.linesFor(label)['react']}
      onAction={actions.run}
      picker={picker}
      reactions={reactions}
    />
  );
}

/** The chips under {@link MatrixReactionsProps.line}, and the button that opens the picker. */
export function MatrixReactions(props: MatrixReactionsProps): JSX.Element | null {
  const { line, label, density, onReact } = props;
  const t = useT();
  const reactions = line.reactions ?? [];
  const canAdd = label !== undefined && (density === 'cards' || reactions.length > 0);
  if (line.redacted || (reactions.length === 0 && !canAdd)) {
    return null;
  }
  return (
    <div aria-label={t('views.matrix_line.reactions')} className={styles['row']} role="group">
      {reactions.map((reaction) => (
        <button
          aria-pressed={reaction.ownEventId !== null}
          className={styles['chip']}
          key={reaction.key}
          onClick={() => {
            onReact({ eventId: line.eventId, key: reaction.key, ownEventId: reaction.ownEventId });
          }}
          type="button"
        >
          <ReactionChip reaction={chipOf(reaction)} />
        </button>
      ))}
      {canAdd ? <AddButton label={label} reactions={reactions.map(chipOf)} /> : null}
    </div>
  );
}
