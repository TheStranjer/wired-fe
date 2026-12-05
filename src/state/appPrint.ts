/**
 * The print action of the core reducer (AGENTS.md "Layout") and its
 * transition: one client message at the bottom of the window that takes it. Like ./appReducer it
 * names only the slice of the app state it needs, and hands that slice back
 * with the line added.
 */

import { type Alert, queueAlert } from './alerts';
import { printTarget, putBuffer } from './appReducer';
import { type Buffer, EMPTY_BUFFER, appendSystem, type LineLevel } from './buffer';
import type { WindowsState } from '../windows/model';

/** One client line to print. */
export type PrintLine = {
  /** The window to print in, or null for the active one; unknown means window 1. */
  readonly windowId: string | null;
  readonly date: Date;
  readonly level: LineLevel;
  readonly text: string;
  /** Decorative ASCII art (WFE-135): the view hides it from assistive technology. */
  readonly decorative?: boolean;
  /** Where a feed keeps a catch-up's gap line (./buffer). */
  readonly gapAt?: number;
};

/** The print action, named so its fields can be passed around as one. */
export type PrintAction = { readonly type: 'print' } & PrintLine;

/** The action that prints a client line into a window (the active one for null), stamped now. */
export function printAction(windowId: string | null, level: LineLevel, text: string): PrintAction {
  return { type: 'print', windowId, date: new Date(), level, text };
}

/** What printing reads and writes: the windows, their scrollbacks and the counter. */
export type PrintSlice = {
  readonly windows: WindowsState;
  readonly buffers: ReadonlyMap<string, Buffer>;
  readonly seq: number;
};

/** The state with {@link line} at the bottom of the window that takes it, keyed by `seq`. */
export function withPrinted<S extends PrintSlice>(state: S, line: PrintLine): S {
  const id = printTarget(state.windows, line.windowId);
  const { date, level, text, decorative, gapAt } = line;
  const buffer = appendSystem(
    state.buffers.get(id) ?? EMPTY_BUFFER,
    {
      date,
      level,
      text,
      ...(decorative === true ? { decorative } : {}),
      ...(gapAt === undefined ? {} : { gapAt }),
    },
    state.seq,
  );
  return { ...state, buffers: putBuffer(state.buffers, id, buffer), seq: state.seq + 1 };
}

/**
 * {@link withPrinted}, and an error line also queues its modal alert (WFE-271),
 * keyed by the counter value the line is printed under.
 */
export function withPrintedAlert<S extends PrintSlice & { readonly alerts: readonly Alert[] }>(
  state: S,
  line: PrintLine,
): S {
  const printed = withPrinted(state, line);
  return line.level === 'error'
    ? { ...printed, alerts: queueAlert(state.alerts, state.seq, line.text) }
    : printed;
}
