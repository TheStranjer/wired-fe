/**
 * Tests for catching up a window in parts (decision 21): each part has its own
 * one place in flight, and unmounting aborts what is out.
 */
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState, type JSX } from 'react';
import { describe, expect, it } from 'vitest';

import { useCatchUpParts } from './useCatchUp';
import { catchUpsOf, sourceKey } from '../state/bufferAsks';
import type { FeedSourceRef } from '../state/feeds';
import { appReducer } from '../state/reducer';
import { bufferFor } from '../state/selectors';
import { AppStateProvider, useAppState } from '../state/StateContext';
import { gate } from '../test/catchUp';
import { A_HOME_REF, A_HOME_WINDOW, catchUpDesk } from '../test/catchUpDesk';
import { A_HOME, B_HOME } from '../test/feedHost';
import { mount } from '../test/streamHarness';

/** What one run was given. */
type Run = { readonly parts: readonly string[]; readonly signal: AbortSignal };

/** A loader of the two sources that records its runs and holds them open. */
function Parts(props: { readonly runs: Run[]; readonly held: Promise<void> }): JSX.Element | null {
  const buffer = bufferFor(useAppState(), A_HOME_WINDOW);
  const asked = [A_HOME, B_HOME].map((ref) => ({
    part: sourceKey(ref),
    asks: catchUpsOf(buffer, ref),
  }));
  useCatchUpParts(A_HOME_WINDOW, asked, async (signal, parts) => {
    props.runs.push({ parts: [...parts], signal });
    await props.held;
  });

  return null;
}

/** A loader with no part until the `add` button gives it one. */
function Growing(props: { readonly runs: Run[] }): JSX.Element {
  const [added, setAdded] = useState(false);
  const { catchUps } = bufferFor(useAppState(), A_HOME_WINDOW);
  const asked = added ? [{ part: 'late', asks: catchUps }] : [];
  useCatchUpParts(A_HOME_WINDOW, asked, async (signal, parts) => {
    await Promise.resolve(props.runs.push({ parts: [...parts], signal }));
  });
  return (
    <button
      onClick={() => {
        setAdded(true);
      }}
      type="button"
    >
      add
    </button>
  );
}

function setUp() {
  const runs: Run[] = [];
  const held = gate();
  const view = mount(catchUpDesk([A_HOME_REF]), <Parts held={held.opened} runs={runs} />);
  const ask = (...sources: readonly FeedSourceRef[]): void => {
    act(() => {
      view.live.dispatch({ type: 'catchUp', windowId: A_HOME_WINDOW, sources });
    });
  };
  return { runs, held, ask, unmount: view.unmount };
}

describe(useCatchUpParts, () => {
  it('runs a second source while the first is out, and ignores a repeat', () => {
    const { runs, ask } = setUp();

    ask(A_HOME);
    ask(B_HOME);
    ask(A_HOME);

    expect(runs.map(({ parts }) => parts)).toStrictEqual([
      [sourceKey(A_HOME)],
      [sourceKey(B_HOME)],
    ]);
  });

  it('frees the place once a run is over', async () => {
    const { runs, held, ask } = setUp();
    ask(A_HOME);

    await act(async () => {
      held.open();
      await held.opened;
    });
    ask(A_HOME);

    expect(runs).toHaveLength(2);
  });

  it('does not answer for asks a part had before it was there', () => {
    const runs: Run[] = [];
    const asked = appReducer(catchUpDesk([A_HOME_REF]), {
      type: 'catchUp',
      windowId: A_HOME_WINDOW,
    });
    render(
      <AppStateProvider initial={asked}>
        <Growing runs={runs} />
      </AppStateProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'add' }));

    expect(runs).toStrictEqual([]);
  });

  it('aborts what is out when unmounted', () => {
    const { runs, ask, unmount } = setUp();
    ask(A_HOME, B_HOME);

    unmount();

    expect(runs.map(({ signal }) => signal.aborted)).toStrictEqual([true]);
  });
});
