/**
 * Tests for impressions the server does not take: a failed batch is dropped
 * and sending goes on, but a 403 stops it for the account until the page is
 * loaded again, also in a window mounted anew.
 */
import { act, fireEvent, render, screen } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { useState, type JSX } from 'react';
import { describe, expect, it } from 'vitest';

import { useImpressions } from './useImpressions';
import { getPreferences } from '../../api/endpoints/connectedPreferences';
import { seeded } from '../../test/appSessions';
import { LAIN } from '../../test/bookmarkDesk';
import { consenting, reportOf, serveImpressions } from '../../test/impressions';

/** A stand-in window: one button opening a link from post 7. */
function Opener(): JSX.Element {
  const { opened } = useImpressions(LAIN.key);
  return (
    <button
      onClick={() => {
        opened('7', 'link');
      }}
      type="button"
    >
      open
    </button>
  );
}

/** The window and the button that closes and reopens it. */
function Host(): JSX.Element {
  const [isShown, setIsShown] = useState(true);
  return (
    <>
      {isShown ? <Opener /> : null}
      <button
        onClick={() => {
          setIsShown((shown) => !shown);
        }}
        type="button"
      >
        toggle
      </button>
    </>
  );
}

/** Press the button called `name`. */
function press(name: string): void {
  act(() => {
    fireEvent.click(screen.getByRole('button', { name }));
  });
}

/** Open a link, close the window so it sends, wait for that, and reopen it. */
async function openAndClose(): Promise<void> {
  press('open');
  press('toggle');
  await act(async () => {
    await getPreferences(LAIN);
  });
  press('toggle');
}

/** Show the window of a learning account and close it three times over. */
async function threeWindows(answers: readonly Response[]): Promise<unknown[]> {
  const sent = serveImpressions(answers);
  render(<Host />, { wrapper: seeded(consenting('learning')) });
  await openAndClose();
  await openAndClose();
  await openAndClose();
  return sent;
}

const REPORT = reportOf('7', 0, { opened_link: true });

describe('refused impressions', () => {
  it('keeps sending after a network error and a server error', async () => {
    const sent = await threeWindows([
      HttpResponse.error(),
      HttpResponse.json({ error: 'broken' }, { status: 500 }),
    ]);

    expect(sent).toStrictEqual([REPORT, REPORT, REPORT]);
  });

  it('sends no more for the account after a 403', async () => {
    const sent = await threeWindows([HttpResponse.json({ error: 'no' }, { status: 403 })]);

    expect(sent).toStrictEqual([REPORT]);
  });
});
