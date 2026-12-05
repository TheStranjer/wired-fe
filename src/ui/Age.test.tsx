import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Age } from './Age';

/** The moment the page is at: 2026-12-05 14:02 local. */
const NOW = new Date(2026, 11, 5, 14, 2);

/** The moment {@link ms} before {@link NOW}. */
function ago(ms: number): Date {
  return new Date(NOW.getTime() - ms);
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

describe(Age, () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the age, with the ISO datetime and the full local moment', () => {
    const date = ago(12 * MINUTE);
    render(<Age date={date} format="24h" />);

    const time = screen.getByText('12m');

    expect(time).toHaveAttribute('datetime', date.toISOString());
    expect(time).toHaveAttribute('title', '2026-12-05 13:50');
    expect(time).toHaveAccessibleName('12 minutes ago, 2026-12-05 13:50');
  });

  it('writes the full moment on the reader’s 12-hour clock', () => {
    render(<Age date={ago(12 * MINUTE)} format="12h" />);

    expect(screen.getByText('12m')).toHaveAttribute('title', '2026-12-05 1:50pm');
  });

  it.each([
    [0, 'now', 'just now, 2026-12-05 14:02'],
    [12_000, '12s', '12 seconds ago, 2026-12-05 14:01'],
    [MINUTE, '1m', '1 minute ago, 2026-12-05 14:01'],
    [3 * HOUR, '3h', '3 hours ago, 2026-12-05 11:02'],
    [5 * DAY, '5d', '5 days ago, 2026-11-30 14:02'],
  ])('says %i ms ago as %s', (elapsed, short, spoken) => {
    render(<Age date={ago(elapsed)} format="24h" />);

    expect(screen.getByText(short)).toHaveAccessibleName(spoken);
  });

  it('shows the date once a week has passed', () => {
    render(<Age date={new Date('2026-11-24T12:00:00.000Z')} format="24h" />);

    expect(screen.getByText('2026-11-24')).toHaveAccessibleName(/^2026-11-2\d \d\d:\d\d$/u);
  });

  it('moves from 59s to 1m on the next tick', () => {
    render(<Age date={ago(44_000)} format="24h" />);
    act(() => {
      vi.advanceTimersByTime(15_000);
    });

    expect(screen.getByText('59s')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(15_000);
    });

    expect(screen.getByText('1m')).toBeInTheDocument();
  });

  it('shares one timer between many ages', () => {
    render(
      <>
        <Age date={ago(MINUTE)} format="24h" />
        <Age date={ago(HOUR)} format="24h" />
        <Age date={ago(DAY)} format="24h" />
      </>,
    );

    expect(vi.getTimerCount()).toBe(1);
  });
});
