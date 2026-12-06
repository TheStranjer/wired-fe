/**
 * What the recipients tests of the composer window share (WFE-478): a session
 * with a reply composer bound to a post, on a server that does or does not list
 * recipients; a probe of what the session holds and a button that opens the
 * composer's list; and the render of it all behind a line runner of the test's
 * choosing. The posts come from the tests (src/test/replyRecipients).
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { type JSX, useState } from 'react';
import { assert, vi } from 'vitest';

import { LAIN, openedComposer } from './composerSession';
import { ComposerWindow } from './ComposerWindow';
import type { Status } from '../../api/schemas/status';
import { capabilitiesOn } from '../../capabilities/testCapabilities';
import type { AppState } from '../../state/appState';
import { composerFields } from '../../state/composerActions';
import { replierFor } from '../../state/replier';
import { replyFields } from '../../state/replyDraft';
import { AppStateProvider, useAppDispatch, useAppState } from '../../state/StateContext';
import { type LineRunner, LineRunnerProvider } from '../../views/LineRunnerContext';

/** The name of the probe's button that opens the composer's list, as `/recipients` does. */
const OPEN_LIST = 'open list';

/** The name of the button that takes the composer window away. */
export const TAKE_AWAY = 'take away';

/** A session with a reply composer bound to {@link post}, on a server that does or does not list recipients. */
export function replying(post: Status, listed = true): AppState {
  const detected = openedComposer([
    {
      type: 'profile',
      profile: {
        origin: LAIN.origin,
        title: 'wired',
        capabilities: capabilitiesOn('wired', listed ? ['explicitAddressing'] : []),
      },
    },
  ]);
  const fields = replyFields(post, {
    ...replierFor(detected, LAIN.key),
    accountKey: LAIN.key,
    defaultVisibility: 'public',
  });
  return { ...detected, composers: new Map([[detected.windows.activeId, fields]]) };
}

/** What the tests read of the session, and a button that opens the composer's list. */
function Probe(): JSX.Element {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const windowId = state.windows.activeId;
  const { recipients } = composerFields(state, windowId);
  const shown = {
    open: state.recipientList,
    addressed: recipients?.addressed ?? null,
    alerts: state.alerts.map((alert) => alert.text),
  };
  return (
    <>
      <p data-testid="probe">{JSON.stringify(shown)}</p>
      <button
        onClick={() => {
          dispatch({ type: 'recipientList', windowId, open: true });
        }}
        type="button"
      >
        {OPEN_LIST}
      </button>
    </>
  );
}

/** The composer window, which a button can take away. */
function Shown(props: { readonly windowId: string }): JSX.Element {
  const [gone, setGone] = useState(false);
  return (
    <>
      {gone ? null : <ComposerWindow windowId={props.windowId} />}
      <button
        onClick={() => {
          setGone(true);
        }}
        type="button"
      >
        {TAKE_AWAY}
      </button>
    </>
  );
}

/** The runner that answers every line with {@link outcome}. */
export function answering(
  outcome: Awaited<ReturnType<LineRunner>>,
): ReturnType<typeof vi.fn<LineRunner>> {
  return vi.fn<LineRunner>(async () => await Promise.resolve(outcome));
}

/** Show the reply composer of {@link state}, with {@link runner} behind the command line. */
export function renderReply(state: AppState, runner: LineRunner = answering({ ok: true })): void {
  render(
    <AppStateProvider initial={state}>
      <LineRunnerProvider runner={runner}>
        <Shown windowId={state.windows.activeId} />
        <Probe />
      </LineRunnerProvider>
    </AppStateProvider>,
  );
}

/** What the probe shows. */
type Seen = { open: string | null; addressed: string[] | null; alerts: string[] };

/** The probe, parsed. */
export function seen(): Seen {
  return JSON.parse(screen.getByTestId('probe').textContent) as Seen;
}

/** The box of the open list. */
export const DIALOG = { name: 'Reply recipients' };

/** Open the composer's list of recipients, as `/recipients` does. */
export function openList(): void {
  fireEvent.click(screen.getByRole('button', { name: OPEN_LIST }));
}

/** The state with the draft's recipients {@link addressed}. */
export function addressing(state: AppState, addressed: readonly string[]): AppState {
  const id = state.windows.activeId;
  const fields = composerFields(state, id);
  const { recipients } = fields;
  assert(recipients !== undefined);
  return {
    ...state,
    composers: new Map([[id, { ...fields, recipients: { ...recipients, addressed } }]]),
  };
}

/** The state with the draft as a reply saved before recipients were kept: no `recipients` at all. */
export function withoutRecipients(state: AppState): AppState {
  const id = state.windows.activeId;
  const fields = { ...composerFields(state, id), recipients: undefined };
  return { ...state, composers: new Map([[id, fields]]) };
}
