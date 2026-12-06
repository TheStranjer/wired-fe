/**
 * Tests for the "Post as" pick on a reply composer (WFE-477): the reply fields
 * are built again for the new account — the respondents' handles move into the
 * text on a Mastodon account and into the recipients on a Wired one — and the
 * text the reader typed stays put.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import type { JSX } from 'react';
import { describe, expect, it } from 'vitest';

import { BOB, LAIN, openedComposer } from './composerSession';
import { useAccountPick } from './useAccountPick';
import { capabilitiesOn } from '../../capabilities/testCapabilities';
import type { AppState } from '../../state/appState';
import { composerFields } from '../../state/composerActions';
import { replierFor } from '../../state/replier';
import { replyFields } from '../../state/replyDraft';
import { AppStateProvider, useAppState } from '../../state/StateContext';
import { status } from '../../test/fixtures';

/** Nine's post, naming alice and the replier. */
const POST = status('7', {
  account: { ...status('x').account, acct: 'nine@pleroma.example' },
  mentions: [{ id: 'a', username: 'alice', acct: 'alice@wired.example', url: 'https://x/a' }],
});

/** The composer window and the session around it: lain's Wired lists recipients, bob's Mastodon does not. */
function replying(typed?: string): AppState {
  const detected = openedComposer([
    {
      type: 'profile',
      profile: {
        origin: LAIN.origin,
        title: 'wired',
        capabilities: capabilitiesOn('wired', ['explicitAddressing']),
      },
    },
  ]);
  const windowId = detected.windows.activeId;
  const fields = replyFields(POST, {
    ...replierFor(detected, LAIN.key),
    accountKey: LAIN.key,
    defaultVisibility: 'public',
  });
  return {
    ...detected,
    composers: new Map([[windowId, typed === undefined ? fields : { ...fields, text: typed }]]),
  };
}

/** Buttons that pick bob and lain for the composer, and what its fields hold. */
function Picker(): JSX.Element {
  const state = useAppState();
  const windowId = state.windows.activeId;
  const pick = useAccountPick(windowId, false);
  const { text, recipients } = composerFields(state, windowId);
  return (
    <>
      <button
        onClick={() => {
          pick(BOB.key);
        }}
        type="button"
      >
        {'pick bob'}
      </button>
      <button
        onClick={() => {
          pick(LAIN.key);
        }}
        type="button"
      >
        {'pick lain'}
      </button>
      <p data-testid="fields">{JSON.stringify({ text, recipients })}</p>
    </>
  );
}

/** A button that picks bob for a window that is no longer there. */
function Gone(): JSX.Element {
  const pick = useAccountPick('no-such-window', false);
  return (
    <button
      onClick={() => {
        pick(BOB.key);
      }}
      type="button"
    >
      {'pick gone'}
    </button>
  );
}

/** The two accts the post answers. */
const ACCTS = ['nine@pleroma.example', 'alice@wired.example'];

/** The fields of the composer as the probe prints them. */
type Shown = { text: string; recipients: { all: string[]; addressed: string[] } };

/** What the probe prints for {@link fields}. */
function printed(fields: Shown): string {
  return JSON.stringify(fields);
}

/** The probe's element. */
function probe(): HTMLElement {
  return screen.getByTestId('fields');
}

/** Match the text as is, whitespace and all. */
const EXACT = { normalizeWhitespace: false };

describe('picking another account for a reply composer', () => {
  it('moves the recipients into the text for Mastodon, and back for Wired', () => {
    render(
      <AppStateProvider initial={replying()}>
        <Picker />
      </AppStateProvider>,
    );
    const accts = ['nine@pleroma.example', 'alice@wired.example'];

    const onWired = printed({ text: '', recipients: { all: accts, addressed: accts } });

    expect(probe()).toHaveTextContent(onWired, EXACT);

    fireEvent.click(screen.getByRole('button', { name: 'pick bob' }));

    expect(probe()).toHaveTextContent(
      printed({
        text: '@nine@pleroma.example @alice@wired.example ',
        recipients: { all: [], addressed: [] },
      }),
      EXACT,
    );

    fireEvent.click(screen.getByRole('button', { name: 'pick lain' }));

    expect(probe()).toHaveTextContent(onWired, EXACT);
  });

  it('leaves a window that is gone alone', () => {
    render(
      <AppStateProvider initial={replying()}>
        <Gone />
        <Picker />
      </AppStateProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'pick gone' }));

    expect(probe()).toHaveTextContent(
      printed({ text: '', recipients: { all: ACCTS, addressed: ACCTS } }),
      EXACT,
    );
  });

  it('keeps the text the reader typed', () => {
    render(
      <AppStateProvider initial={replying('my own words')}>
        <Picker />
      </AppStateProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'pick bob' }));

    expect(probe()).toHaveTextContent(
      printed({ text: 'my own words', recipients: { all: [], addressed: [] } }),
      EXACT,
    );
  });
});
