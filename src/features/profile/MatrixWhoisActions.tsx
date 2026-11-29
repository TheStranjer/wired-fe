/**
 * The actions of a Matrix whois (WFE-379, decision 6): Message, which runs
 * `/query`, Verify, which runs `/verify` (WFE-400; for the viewer's own whois
 * it verifies their other devices), and Invite, Kick and Ban, which run `/invite`, `/kick` and `/ban`
 * when the room that was focused when the whois opened allows them
 * (src/state/matrixWhois). The room commands act on the focused window, which
 * is this one, so each of them runs after a `/win` that focuses the room's
 * window. Each button runs the lines a typed command would; what the command
 * refuses is said under the buttons.
 */

import type { JSX } from 'react';

import styles from './MatrixWhois.module.css';
import { useT } from '../../i18n/I18nProvider';
import type { MessageKey } from '../../i18n/messages';
import type { MemberAction } from '../../state/matrixMemberActions';
import { useRunLine } from '../../views/useRunLine';

/** The button text of each membership action. */
const LABELS: Record<MemberAction, MessageKey> = {
  invite: 'features.profile.invite',
  kick: 'features.profile.kick',
  ban: 'features.profile.ban',
};

/** The buttons for {@link userId}: Message unless it is the viewer, then each of {@link actions}. */
export function MatrixWhoisActions(props: {
  readonly userId: string;
  readonly isMe: boolean;
  readonly actions: readonly MemberAction[];
  /** The number of the room's window, which an action focuses before it runs. */
  readonly roomNumber: number | null;
}): JSX.Element {
  const { userId, isMe, actions, roomNumber } = props;
  const t = useT();
  const { run, refusal } = useRunLine();
  const button = (label: string, command: string, ...before: readonly string[]): JSX.Element => (
    <button
      key={command}
      className={styles['action']}
      type="button"
      onClick={() => {
        run(...before, `/${command} ${userId}`);
      }}
    >
      {label}
    </button>
  );
  const focusRoom = roomNumber === null ? [] : [`/win ${String(roomNumber)}`];
  return (
    <>
      <div aria-label={t('features.profile.actions')} className={styles['actions']} role="group">
        {isMe ? null : button(t('features.profile.message'), 'query')}
        {button(t('features.profile.verify'), 'verify')}
        {actions.map((action) => button(t(LABELS[action]), action, ...focusRoom))}
      </div>
      {refusal === null ? null : <p className={styles['error']}>{refusal}</p>}
    </>
  );
}
