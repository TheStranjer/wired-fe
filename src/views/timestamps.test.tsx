/**
 * Tests for the time a post shows (WFE-431, decision 15): cards show its age by
 * default and the clock under `timestamps: 'clock'`, turned live; IRC lines
 * show the clock whatever the setting says.
 */
import { act, fireEvent, screen } from '@testing-library/react';
import type { JSX } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { NotificationLine } from './NotificationLine';
import { formatClock } from '../i18n/format';
import type { NotificationLineData } from '../state/buffer';
import { DEFAULT_SETTINGS, type Settings } from '../state/settings';
import { useAppDispatch } from '../state/StateContext';
import { status, TEST_DATE } from '../test/fixtures';
import { LINE_SETTINGS } from '../test/lineSettings';
import { note, renderLine, seeded } from '../test/notificationCards';

/** The fixtures' moment on the 24-hour clock. */
const CLOCK = formatClock('en', new Date(TEST_DATE), '24h');

/** The notification line beside a button that turns the setting to the clock. */
function Switched(props: {
  readonly windowId: string;
  readonly line: NotificationLineData;
}): JSX.Element {
  const dispatch = useAppDispatch();
  return (
    <>
      <NotificationLine line={props.line} windowId={props.windowId} />
      <button
        onClick={() => {
          dispatch({ type: 'settings', settings: { timestamps: 'clock' } });
        }}
        type="button"
      >
        switch
      </button>
    </>
  );
}

describe('the time a post shows', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date(Date.parse(TEST_DATE) + 12 * 60_000) });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('is its age on a notification card and the post card under it, until switched', () => {
    renderLine(Switched, seeded(note('mention', status('a'))));

    expect(screen.getAllByText('12m')).toHaveLength(2);
    expect(screen.queryByText(CLOCK)).toBeNull();

    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'switch' }));
    });

    expect(screen.getAllByText(CLOCK)).toHaveLength(2);
    expect(screen.queryByText('12m')).toBeNull();
  });

  it.each<Settings>([LINE_SETTINGS, { ...LINE_SETTINGS, timestamps: 'clock' }])(
    'is the clock on IRC lines under $timestamps',
    (settings) => {
      renderLine(NotificationLine, seeded(note('mention', status('a')), settings));

      expect(screen.getByText(CLOCK)).toBeInTheDocument();
      expect(screen.queryByText('12m')).toBeNull();
    },
  );

  it('is the clock on a notification sentence line by default too', () => {
    const settings: Settings = { ...DEFAULT_SETTINGS, density: 'lines' };

    renderLine(NotificationLine, seeded(note('follow', null), settings));

    expect(screen.getByText(CLOCK)).toBeInTheDocument();
  });
});
