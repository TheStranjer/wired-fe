/**
 * Tests for the menu button's `onOpen`: called when a click or a key opens the
 * closed menu, and not again while it is open or as it closes.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Mock } from 'vitest';

import { MenuButton } from './MenuButton';

/** Draws a one-row menu; answers its button and the spy of its openings. */
function show(): { readonly button: HTMLElement; readonly onOpen: Mock<() => void> } {
  const onOpen = vi.fn<() => void>();
  render(
    <MenuButton
      glyph="▾"
      items={[{ id: 'a', label: 'Alpha' }]}
      label="Rows"
      onOpen={onOpen}
      onSelect={vi.fn()}
    />,
  );
  return { button: screen.getByRole('button', { name: 'Rows' }), onOpen };
}

describe('the menu button’s onOpen', () => {
  it('is told of a click that opens and not of the one that closes', () => {
    const { button, onOpen } = show();

    fireEvent.click(button);
    fireEvent.click(button);

    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('is told of a key that opens, once', () => {
    const { button, onOpen } = show();

    fireEvent.keyDown(button, { key: 'ArrowDown' });
    fireEvent.keyDown(button, { key: 'ArrowUp' });

    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});
