/**
 * The trust mark before a Matrix message's nick (WFE-401): a small shield for
 * a decrypted message whose sender is not fully trusted, and an open lock for
 * one sent in the clear in an encrypted room. The shapes differ (`⛉` an
 * outlined shield for grey, `⛊` a filled one for red, `🔓` for plaintext), so
 * colour is never the only cue (decision 16); the text alternative and the
 * tooltip say why in plain words. A grey shield hides when `/set matrixShields
 * off`; a red one and the not-encrypted mark always show. Purely
 * presentational.
 */
import type { JSX } from 'react';

import styles from './ShieldMark.module.css';
import { useT } from '../i18n/I18nProvider';
import type { MessageKey } from '../i18n/messages';
import type { MatrixLine } from '../matrix/lines/types';
import type { ShieldReason } from '../state/matrixTimelineTypes';

/** The words for each reason a shield is not clear. */
const REASON_KEYS: Readonly<Record<ShieldReason, MessageKey>> = {
  authenticity_not_guaranteed: 'views.matrix_line.shield_authenticity_not_guaranteed',
  unknown_device: 'views.matrix_line.shield_unknown_device',
  unsigned_device: 'views.matrix_line.shield_unsigned_device',
  unverified_identity: 'views.matrix_line.shield_unverified_identity',
  verification_violation: 'views.matrix_line.shield_verification_violation',
  mismatched_sender: 'views.matrix_line.shield_mismatched_sender',
  other: 'views.matrix_line.shield_other',
};

/** What a mark shows: its shape, its words and its style. */
type Look = { readonly glyph: string; readonly words: MessageKey; readonly tone: string };

/** The mark {@link line} gets, or null for none: a grey shield only when {@link showGrey}. */
function lookOf(line: MatrixLine, showGrey: boolean): Look | null {
  if (line.unencrypted === true) {
    return { glyph: '🔓', words: 'views.matrix_line.not_encrypted', tone: 'plain' };
  }
  const { trust } = line;
  if (trust === undefined || trust.shield === 'none') {
    return null;
  }
  const words = REASON_KEYS[trust.reason];
  if (trust.shield === 'red') {
    return { glyph: '⛊', words, tone: 'red' };
  }
  return showGrey ? { glyph: '⛉', words, tone: 'grey' } : null;
}

/** Props of {@link ShieldMark}. */
export type ShieldMarkProps = {
  readonly line: MatrixLine;
  /** Whether a grey shield shows (`matrixShields`). */
  readonly showGrey: boolean;
};

/** The mark of {@link ShieldMarkProps.line}, followed by a space; nothing when the line has none. */
export function ShieldMark(props: ShieldMarkProps): JSX.Element | null {
  const t = useT();
  const look = lookOf(props.line, props.showGrey);
  if (look === null) {
    return null;
  }
  const text = t(look.words);
  return (
    <>
      <span aria-label={text} className={styles[look.tone]} role="img" title={text}>
        {look.glyph}
      </span>{' '}
    </>
  );
}
