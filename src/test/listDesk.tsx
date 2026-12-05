/**
 * A running command line over the list commands for component tests
 * (AGENTS.md "Testing"): {@link renderListDesk} draws a view over a session of
 * lain and bob, lends it a runner of `/as`, `/list` and `/lists` over the live
 * state and the delete question that is waiting, and shows the open windows and
 * the printed lines so a test can see what happened. The view puts both to use,
 * as this layer may not import the views.
 */
import { render, type RenderResult } from '@testing-library/react';
import { useState } from 'react';
import type { JSX, ReactNode } from 'react';

import { listContext } from './listCommands';
import { runLines } from '../commands/runLines';
import type { CommandOutcome } from '../commands/types';
import { type AppState, printAction } from '../state/appState';
import type { ListDeleteAsk } from '../state/lists';
import { type AppAction, appReducer } from '../state/reducer';
import { AppStateProvider, useAppDispatch, useAppState } from '../state/StateContext';

/** What the desk lends its view: the runner of lines and the delete being asked. */
type Lent = {
  readonly run: (lines: readonly string[]) => Promise<CommandOutcome>;
  readonly ask: ListDeleteAsk | null;
};

/** What a view makes of what the desk lends. */
type View = (lent: Lent) => ReactNode;

/** The session of lain and bob, moved on by {@link actions}. */
export function listSession(...actions: readonly AppAction[]): AppState {
  return actions.reduce(appReducer, listContext().state);
}

/** The view over a live runner, with the probes beside it. */
function LiveDesk({ view }: { readonly view: View }): JSX.Element {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const [base] = useState(listContext);
  const run: Lent['run'] = async (lines) =>
    await runLines(lines, {
      ...base,
      state,
      windows: state.windows,
      dispatch,
      dispatchWindows: (action) => {
        dispatch({ type: 'windows', action });
      },
      print: (text) => {
        dispatch(printAction(null, 'info', text));
      },
    });
  const titles = state.windows.windows.map((win) => win.title).join(',');
  const printed = [...state.buffers.values()]
    .flatMap((buffer) => buffer.lines)
    .map((line) => ('text' in line ? line.text : ''))
    .join('|');
  return (
    <>
      {view({ run, ask: state.listDelete })}
      <output aria-label="windows">{titles}</output>
      <output aria-label="printed">{printed}</output>
    </>
  );
}

/** Draws what {@link view} makes of a live runner over {@link state}. */
export function renderListDesk(state: AppState, view: View): RenderResult {
  return render(
    <AppStateProvider initial={state}>
      <LiveDesk view={view} />
    </AppStateProvider>,
  );
}
