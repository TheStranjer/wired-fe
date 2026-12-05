/**
 * What the catch-up tests share (decision 21): a button asking a window to
 * catch up, as `/refresh` does, and a loader that can be taken off the screen
 * while its window's lines stay.
 */
import { useState, type JSX, type ReactNode } from 'react';

import { useAppDispatch } from '../state/StateContext';

/** Ask window `windowId` to catch up. */
export function CatchUpButton(props: { readonly windowId: string }): JSX.Element {
  const dispatch = useAppDispatch();

  return (
    <button
      onClick={() => {
        dispatch({ type: 'catchUp', windowId: props.windowId });
      }}
      type="button"
    >
      catch up
    </button>
  );
}

/** {@link children} until the `hide` button takes them away. */
export function Hideable(props: { readonly children: ReactNode }): JSX.Element {
  const [shown, setShown] = useState(true);

  return (
    <>
      <button
        onClick={() => {
          setShown(false);
        }}
        type="button"
      >
        hide
      </button>
      {shown ? props.children : null}
    </>
  );
}

/** A promise and the function that settles it: a request held open by a test. */
export function gate(): { readonly opened: Promise<void>; readonly open: () => void } {
  let open: () => void = () => undefined;
  const opened = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { opened, open };
}
