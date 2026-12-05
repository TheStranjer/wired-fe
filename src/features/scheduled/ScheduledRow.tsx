/**
 * One scheduled post (decision 24): its row number and local time, who will
 * see it, its warning and text as typed, how many attachments it has, and the
 * buttons to reschedule it or, after asking, cancel it. Its text cannot be
 * changed: the API has no way to.
 */

import { type JSX, useState } from 'react';

import { CancelDialog } from './CancelDialog';
import { Reschedule } from './Reschedule';
import { RowButtons } from './RowButtons';
import styles from './Scheduled.module.css';
import { useRowActions } from './useRowActions';
import type { ScheduledStatus } from '../../api/schemas/scheduledStatus';
import { formatSchedule } from '../../i18n/format';
import { useLocale, useT } from '../../i18n/I18nProvider';
import { useAppState } from '../../state/StateContext';

/** Props of {@link ScheduledRow}. */
type ScheduledRowProps = {
  readonly item: ScheduledStatus;
  /** The number `/scheduled cancel` and `move` know the row by. */
  readonly number: number;
  /** The window's account, as `/as` names it. */
  readonly handle: string;
};

/** What the post holds: warning, text and the attachment count. */
function Body({ item }: { readonly item: ScheduledStatus }): JSX.Element {
  const t = useT();
  const { text, spoiler_text: warning } = item.params;
  const media = item.media_attachments.length;
  return (
    <>
      {warning === '' ? null : (
        <p className={styles['warning']}>{t('features.scheduled.warning', { warning })}</p>
      )}
      <p className={styles['text']}>{text}</p>
      {media === 0 ? null : (
        <p className={styles['dim']}>{t('features.scheduled.media', { count: media })}</p>
      )}
    </>
  );
}

/** The number, the time and, when the instance said, the audience. */
function Head(props: {
  readonly item: ScheduledStatus;
  readonly number: number;
  readonly time: string;
}): JSX.Element {
  const t = useT();
  const { visibility } = props.item.params;
  return (
    <p className={styles['dim']}>
      <span>{`${String(props.number)}.`}</span> <span>{props.time}</span>{' '}
      {visibility === null ? null : <span>{t(`views.visibility.${visibility}`)}</span>}
    </p>
  );
}

/** Why the last move or cancel was refused, if it was. */
function Refusal({ text }: { readonly text: string | null }): JSX.Element | null {
  return text === null ? null : (
    <p aria-live="polite" className={styles['error']}>
      {text}
    </p>
  );
}

/** The row of {@link ScheduledRowProps.item}. */
export function ScheduledRow({ item, number, handle }: ScheduledRowProps): JSX.Element {
  const locale = useLocale();
  const { clockFormat } = useAppState().settings;
  const [moving, setMoving] = useState(false);
  const [asking, setAsking] = useState(false);
  const actions = useRowActions(handle, number);
  const at = new Date(item.scheduled_at);
  const time = formatSchedule(locale, at, clockFormat);
  const save = async (value: string): Promise<void> => {
    setMoving(!(await actions.move(value)));
  };
  return (
    <li className={styles['row']}>
      <Head item={item} number={number} time={time} />
      <Body item={item} />
      <RowButtons
        moving={moving}
        onCancel={() => {
          setAsking(true);
        }}
        onReschedule={() => {
          setMoving(!moving);
        }}
      />
      {moving ? (
        <Reschedule
          at={at}
          onSave={(value) => {
            void save(value);
          }}
        />
      ) : null}
      <Refusal text={actions.error} />
      {asking ? (
        <CancelDialog
          onClose={() => {
            setAsking(false);
          }}
          onConfirm={() => {
            void actions.cancel();
          }}
          time={time}
        />
      ) : null}
    </li>
  );
}
