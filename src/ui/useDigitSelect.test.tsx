/**
 * Tests for the account picker's keyboard hooks (WFE-282) where no form is
 * mounted yet: a null ref makes both of them do nothing. A named group's
 * checked radio takes focus again when asked to.
 */
import { render, renderHook, screen } from '@testing-library/react';
import { useRef } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { useChosenFocus, useDigitSelect } from './useDigitSelect';

/** A form whose `pet` group has its second radio checked. */
function Pets({ again }: { readonly again: string | null }) {
  const formRef = useRef<HTMLFormElement | null>(null);
  useChosenFocus(formRef, 'pet', again);
  return (
    <form ref={formRef}>
      <input aria-label="cat" name="pet" type="radio" />
      <input aria-label="dog" defaultChecked name="pet" type="radio" />
    </form>
  );
}

describe(useDigitSelect, () => {
  it('does nothing without a form', () => {
    const choose = vi.fn<(key: string) => void>();

    renderHook(() => {
      useDigitSelect({ current: null }, ['k1'], choose);
    });

    expect(choose).not.toHaveBeenCalled();
  });
});

describe(useChosenFocus, () => {
  it('does nothing without a form', () => {
    const focused = document.activeElement;

    renderHook(() => {
      useChosenFocus({ current: null });
    });

    expect(document.activeElement).toBe(focused);
  });

  it("focuses the named group's checked radio, and again when asked", () => {
    const view = render(<Pets again={null} />);
    screen.getByRole('radio', { name: 'dog' }).blur();

    view.rerender(<Pets again="retry" />);

    expect(screen.getByRole('radio', { name: 'dog' })).toHaveFocus();
  });
});
