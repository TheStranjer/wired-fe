/**
 * What a verification window shows for each phase of its session (WFE-399):
 * the request with Accept and Decline, the ready session with "Compare emoji",
 * the seven emoji with "They match" and "They don't match", the end with Close,
 * or the reason in words. A button calls the module's action for the session
 * (src/matrix/crypto/verification); the window changes when the session does.
 */

import type { JSX } from 'react';

import { type ActionButton, Actions } from './Actions';
import { reasonText } from './cancelReason';
import { EmojiList } from './EmojiList';
import styles from './VerificationWindow.module.css';
import { useT } from '../../i18n/I18nProvider';
import type { MessageKey } from '../../i18n/messages';
import {
  type VerificationSession,
  accept,
  cancel,
  confirmMatch,
  reportMismatch,
  startEmoji,
} from '../../matrix/crypto/verification';

/** A line of text in the window. */
function Line(props: { readonly text: string }): JSX.Element {
  return <p className={styles['line']}>{props.text}</p>;
}

/** Runs {@link action} for session {@link id}; a call that fails leaves the window as the session says. */
function run(action: (id: string) => Promise<unknown>, id: string): () => void {
  return () => {
    void action(id).catch(() => undefined);
  };
}

/** The phases that wait for the other side, with the message that says what for. */
const WAITING: Readonly<Record<'started' | 'confirmed', MessageKey>> = {
  started: 'features.verification.waiting_start',
  confirmed: 'features.verification.waiting_confirm',
};

/** The request: ours waits for an answer, theirs asks for one. */
function Requested(props: { readonly session: VerificationSession }): JSX.Element {
  const { id, otherUser, otherDevice, direction } = props.session;
  const t = useT();
  const stop: ActionButton = { label: 'features.verification.cancel', onPress: run(cancel, id) };
  if (direction === 'outgoing') {
    return (
      <>
        <Line text={t('features.verification.waiting_accept', { user: otherUser })} />
        <Actions buttons={[stop]} />
      </>
    );
  }
  const text =
    otherDevice === undefined
      ? t('features.verification.requested_user', { user: otherUser })
      : t('features.verification.requested_device', { user: otherUser, device: otherDevice });
  return (
    <>
      <Line text={text} />
      <Actions
        buttons={[
          { label: 'features.verification.accept', onPress: run(accept, id) },
          { label: 'features.verification.decline', onPress: stop.onPress },
        ]}
      />
    </>
  );
}

/** The emoji to compare, and the two answers. */
function Showing(props: { readonly session: VerificationSession }): JSX.Element {
  const { id, otherUser, emoji } = props.session;
  const t = useT();
  return (
    <>
      <Line text={t('features.verification.emoji_prompt', { user: otherUser })} />
      <EmojiList emoji={emoji ?? []} />
      <Actions
        buttons={[
          { label: 'features.verification.match', onPress: run(confirmMatch, id) },
          { label: 'features.verification.mismatch', onPress: run(reportMismatch, id) },
        ]}
      />
    </>
  );
}

/** A phase that only waits: a line and a way out. */
function Waiting(props: {
  readonly session: VerificationSession;
  readonly message: MessageKey;
}): JSX.Element {
  const t = useT();
  const { id, otherUser } = props.session;
  return (
    <>
      <Line text={t(props.message, { user: otherUser })} />
      <Actions buttons={[{ label: 'features.verification.cancel', onPress: run(cancel, id) }]} />
    </>
  );
}

/** The body of {@link props.session}'s window, for its phase; {@link props.close} shuts the window. */
export function VerificationBody(props: {
  readonly session: VerificationSession;
  readonly close: () => void;
}): JSX.Element {
  const { session, close } = props;
  const t = useT();
  const closing: ActionButton = { label: 'features.verification.close', onPress: close };
  switch (session.phase) {
    case 'requested':
      return <Requested session={session} />;
    case 'ready':
      return (
        <Actions
          buttons={[
            { label: 'features.verification.compare', onPress: run(startEmoji, session.id) },
            { label: 'features.verification.cancel', onPress: run(cancel, session.id) },
          ]}
        />
      );
    case 'showingEmoji':
      return <Showing session={session} />;
    case 'started':
    case 'confirmed':
      return <Waiting session={session} message={WAITING[session.phase]} />;
    case 'done':
      return (
        <>
          <Line text={t('features.verification.done')} />
          <Actions buttons={[closing]} />
        </>
      );
    case 'cancelled':
      return (
        <>
          <Line text={t('features.verification.cancelled')} />
          <Line text={reasonText(t, session.cancelReason)} />
          <Actions buttons={[closing]} />
        </>
      );
  }
}
