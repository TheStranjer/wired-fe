/**
 * Tests for the focus a reply composer takes on opening (WFE-480): the text box
 * is focused with the caret at its end when the composer answers a post and is
 * the active window; any other composer, an inactive one, and a box that is not
 * there yet leave focus alone.
 */
import { renderHook } from '@testing-library/react';
import type { JSX, ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import { openedComposer } from './composerSession';
import { useFocusOnReply } from './useFocusOnReply';
import { AppStateProvider } from '../../state/StateContext';

/** A textarea holding `@nine `, attached to the document. */
function box(): HTMLTextAreaElement {
  const element = document.createElement('textarea');
  element.value = '@nine ';
  document.body.append(element);
  return element;
}

/** Runs the hook on {@link target} for the composer window, as a reply or not, active or not. */
function mount(target: HTMLTextAreaElement | null, windowId: string, isReply: boolean): void {
  const state = openedComposer();
  const wrapper = ({ children }: { readonly children: ReactNode }): JSX.Element => (
    <AppStateProvider initial={state}>{children}</AppStateProvider>
  );
  const ref = { current: target };
  renderHook(
    () => {
      useFocusOnReply(ref, windowId === 'active' ? state.windows.activeId : windowId, isReply);
    },
    { wrapper },
  );
}

describe(useFocusOnReply, () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it('focuses the box of an active reply, the caret behind its text', () => {
    const element = box();

    mount(element, 'active', true);

    expect(element).toHaveFocus();
    expect(element.selectionStart).toBe(6);
  });

  it('leaves focus alone for a composer that answers nothing', () => {
    const element = box();

    mount(element, 'active', false);

    expect(element).not.toHaveFocus();
  });

  it('leaves focus alone for a reply that is not the active window', () => {
    const element = box();

    mount(element, 'elsewhere', true);

    expect(element).not.toHaveFocus();
  });

  it('does nothing when the box is not there', () => {
    expect(() => {
      mount(null, 'active', true);
    }).not.toThrow();
  });
});
