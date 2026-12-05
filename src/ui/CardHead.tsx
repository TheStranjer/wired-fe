/**
 * The top line of a post card (decision 15): the label `[a3]` on the left, the
 * time (the post's age or the clock, as the setting says) on the right and, between them, the account a multi-account feed's
 * item came through (WFE-226). A direct message carries a strip between them,
 * `✉ DM  alice → you, bob`, so it reads as a DM without relying on colour
 * alone (WFE-234). Purely presentational.
 */
import type { JSX } from 'react';

import styles from './CardHead.module.css';
import { CardTime } from './CardTime';
import { type Via, ViaMark } from './ViaMark';
import { useT } from '../i18n/I18nProvider';
import type { ClockFormat, TimestampStyle } from '../lib/time';

/** Who a direct message is between: the sender and the others it names. */
export type DmStrip = {
  readonly from: string;
  readonly to: readonly string[];
};

/** Props of {@link CardHead}. */
export type CardHeadProps = {
  readonly label: string;
  readonly date: Date;
  readonly clockFormat: ClockFormat;
  readonly timestamps: TimestampStyle;
  readonly selected: boolean;
  /** The sender and recipients of a direct message; null for any other post. */
  readonly dm: DmStrip | null;
  /** The account the item came through; null when the window marks none. */
  readonly via: Via | null;
  /** True on a card of a profile's pinned footer, which says so. */
  readonly pinned?: boolean | undefined;
};

/**
 * The label, the DM strip and the account marker when there are any, and the
 * time. The strip reads `✉ DM  alice → you, bob`, or just the sender when
 * nobody else is named.
 */
export function CardHead(props: CardHeadProps): JSX.Element {
  const { label, date, clockFormat, timestamps, selected, dm, via } = props;
  const t = useT();
  const labelClass = [styles['label'], selected ? styles['labelSelected'] : ''].join(' ');
  return (
    <div className={styles['head']}>
      <span className={labelClass}>{`[${label}]`}</span>
      {props.pinned === true ? (
        <span className={styles['pinned']}>{t('ui.card_head.pinned')}</span>
      ) : undefined}
      {dm === null ? undefined : (
        <span className={styles['dm']}>
          {t('ui.card_head.dm_strip', { from: dm.from, count: dm.to.length, to: dm.to.join(', ') })}
        </span>
      )}
      {via === null ? undefined : <ViaMark via={via} form="card" />}
      <CardTime date={date} format={clockFormat} timestamps={timestamps} />
    </div>
  );
}
