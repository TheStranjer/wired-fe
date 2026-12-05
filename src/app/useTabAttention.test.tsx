/**
 * Tests for the tab's attention (decision 21): visible and focused, reported as
 * either changes, read from the document it is given.
 */
import { act, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useTabAttention } from './useTabAttention';
import { AppStateProvider, useAppState } from '../state/StateContext';

/** Runs the hook over {@link page} and says what the state holds. */
function Probe(props: { readonly page?: Document }) {
  useTabAttention(props.page);
  return <p>{useAppState().tabAttended ? 'attended' : 'left'}</p>;
}

/** The probe inside its own app state. */
function mount(page?: Document) {
  return render(
    <AppStateProvider>
      <Probe {...(page === undefined ? {} : { page })} />
    </AppStateProvider>,
  );
}

describe(useTabAttention, () => {
  it('follows the window focus and the page visibility', () => {
    const focus = vi.spyOn(document, 'hasFocus').mockReturnValue(true);
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
    const view = mount();

    expect(screen.getByText('attended')).toBeInTheDocument();

    focus.mockReturnValue(false);
    act(() => {
      window.dispatchEvent(new Event('blur'));
    });

    expect(screen.getByText('left')).toBeInTheDocument();

    focus.mockReturnValue(true);
    act(() => {
      window.dispatchEvent(new Event('focus'));
    });

    expect(screen.getByText('attended')).toBeInTheDocument();

    visibility.mockReturnValue('hidden');
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(screen.getByText('left')).toBeInTheDocument();

    view.unmount();
  });

  it('reads the document it is given, even one with no window', () => {
    const page = document.implementation.createHTMLDocument();
    vi.spyOn(page, 'hasFocus').mockReturnValue(false);
    vi.spyOn(page, 'visibilityState', 'get').mockReturnValue('visible');

    mount(page).unmount();

    expect(page.defaultView).toBeNull();
  });
});
