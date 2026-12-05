/**
 * The time on a card (decision 15): the post's age by default, or the clock
 * time when the `timestamps` setting says so. IRC lines do not use this; they
 * always show {@link Timestamp}.
 */
import type { JSX } from 'react';

import { Age } from './Age';
import { Timestamp } from './Timestamp';
import type { ClockFormat, TimestampStyle } from '../lib/time';

/** The moment to show, the reader's clock format and which of the two forms to use. */
export type CardTimeProps = {
  readonly date: Date;
  readonly format: ClockFormat;
  readonly timestamps: TimestampStyle;
};

/** {@link Age} or {@link Timestamp}, as the setting says. */
export function CardTime(props: CardTimeProps): JSX.Element {
  const { date, format, timestamps } = props;
  return timestamps === 'age' ? (
    <Age date={date} format={format} />
  ) : (
    <Timestamp date={date} format={format} />
  );
}
