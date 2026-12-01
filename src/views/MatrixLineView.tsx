/**
 * One Matrix room line, drawn the way a post is (decision 15): in `lines`
 * density as an IRC line, `23:04 <nick> text`, and in `cards` density as a
 * head (nick and clock) over the body. The nick is the shared ../ui/Nick, the
 * reader's own accent-coloured; an emote has none, its text already reads
 * `* name body`. The body is ./MatrixLineText (sanitized HTML or plain text),
 * a media message adds ./MatrixLineMedia, on its own left-aligned row under
 * the line's text whatever its size (WFE-416), and a redacted (with the reason, when
 * the redaction gave one), edited, unsent or unsupported line says so in words.
 * A line carries its short label (`[a3]`, WFE-385) that commands name it by, and
 * a reply opens with the line of the message it answers (./MatrixReplyLine).
 * A shield glyph before the nick tells how far the sender's device is trusted,
 * and an open lock that the message was sent in the clear in an encrypted room
 * (./ShieldMark, WFE-401).
 */
import type { JSX } from 'react';

import { MatrixLineMedia } from './MatrixLineMedia';
import { MatrixLineText } from './MatrixLineText';
import styles from './MatrixLineView.module.css';
import { type ClickedReaction, MatrixReactions } from './MatrixReactions';
import { type MatrixReply, MatrixReplyLine } from './MatrixReplyLine';
import { ShieldMark } from './ShieldMark';
import { UNDECRYPTABLE_KEYS } from './undecryptableKeys';
import { useT } from '../i18n/I18nProvider';
import type { ClockFormat } from '../lib/time';
import type { MatrixLine } from '../matrix/lines/types';
import type { Density } from '../state/settings';
import { useAppState } from '../state/StateContext';
import { Nick } from '../ui/Nick';
import { Timestamp } from '../ui/Timestamp';

/** Props of {@link MatrixLineView}. */
export type MatrixLineViewProps = {
  readonly line: MatrixLine;
  /** The account of the window the line is in; its media opens as it. */
  readonly accountKey: string | null;
  /** The window's resolved density. */
  readonly density: Density;
  /** How the clock is rendered. */
  readonly clockFormat: ClockFormat;
  /** The short label commands name the line by; null while it has none (an unsent echo). */
  readonly label: string | null;
  /** The message this line answers; null when it is no reply. */
  readonly reply: MatrixReply | null;
  /** Called with an event id when the reader clicks the reply line. */
  readonly onJump: (eventId: string) => void;
  /** Called with the reaction chip clicked. */
  readonly onReact: (clicked: ClickedReaction) => void;
};

/** The class that tones the body: an unsent line reads dim or in error, a notice dim, an emote accent. */
function toneOf(line: MatrixLine): string | undefined {
  if (line.failed) {
    return styles['failed'];
  }
  if (line.pending) {
    return styles['pending'];
  }
  if (line.variant === 'notice') {
    return styles['notice'];
  }
  return line.variant === 'emote' ? styles['emote'] : undefined;
}

/** The words that follow a line's text: unsupported, unable to decrypt, edited, not sent. */
function Markers(props: { readonly line: MatrixLine }): JSX.Element {
  const { line } = props;
  const t = useT();
  return (
    <>
      {line.variant === 'unsupported' ? (
        <span className={styles['marker']}> {t('views.matrix_line.unsupported')}</span>
      ) : null}
      {line.undecryptable === undefined ? null : (
        <span className={styles['marker']}> {t(UNDECRYPTABLE_KEYS[line.undecryptable])}</span>
      )}
      {line.edited ? (
        <span className={styles['marker']}> {t('views.matrix_line.edited')}</span>
      ) : null}
      {line.failed ? (
        <span className={styles['failed']}> {t('views.matrix_line.failed')}</span>
      ) : null}
    </>
  );
}

/** The text of the line, its media and its markers; a redacted line says it was deleted. */
function Body(props: Pick<MatrixLineViewProps, 'line' | 'accountKey'>): JSX.Element {
  const { line, accountKey } = props;
  const t = useT();
  if (line.redacted) {
    const reason = line.redactedReason;
    return (
      <span className={styles['marker']}>
        {reason === undefined
          ? t('views.matrix_line.redacted')
          : t('views.matrix_line.redacted_reason', { reason })}
      </span>
    );
  }
  return (
    <span className={toneOf(line)}>
      <MatrixLineText line={line} />
      <Markers line={line} />
      {line.media === undefined ? null : (
        <span className={styles['media']}>
          <MatrixLineMedia accountKey={accountKey} media={line.media} />
        </span>
      )}
    </span>
  );
}

/** The trust mark of the line and the sender's nick: no nick on an emote, whose text already names the sender. */
function Sender(props: { readonly line: MatrixLine }): JSX.Element {
  const { line } = props;
  const { settings } = useAppState();
  return (
    <>
      <ShieldMark line={line} showGrey={settings.matrixShields} />
      {line.variant === 'emote' ? null : (
        <Nick fullHandle={line.sender.userId} handle={line.sender.name} self={line.isOwn} />
      )}
    </>
  );
}

/** The short label of a line, dim, as `[a3]`; nothing for a line without one. */
function Label(props: { readonly label: string | null }): JSX.Element | null {
  return props.label === null ? null : <span className={styles['marker']}>[{props.label}] </span>;
}

/** One line of a Matrix room, in the density asked for. */
export function MatrixLineView(props: MatrixLineViewProps): JSX.Element {
  const { line, accountKey, density, clockFormat, label, reply, onJump, onReact } = props;
  const date = new Date(line.ts);
  const answered = reply === null ? null : <MatrixReplyLine onJump={onJump} reply={reply} />;
  const reactions = (
    <MatrixReactions density={density} label={label} line={line} onReact={onReact} />
  );
  if (density === 'cards') {
    return (
      <article className={styles['card']}>
        <div className={styles['head']}>
          <Label label={label} />
          <Sender line={line} />
          <Timestamp date={date} format={clockFormat} />
        </div>
        {answered}
        <div className={styles['body']}>
          <Body accountKey={accountKey} line={line} />
        </div>
        {reactions}
      </article>
    );
  }
  return (
    <div className={styles['line']}>
      {answered === null ? null : <div>{answered}</div>}
      <Label label={label} />
      <Timestamp date={date} format={clockFormat} /> <Sender line={line} />{' '}
      <Body accountKey={accountKey} line={line} />
      {reactions}
    </div>
  );
}
