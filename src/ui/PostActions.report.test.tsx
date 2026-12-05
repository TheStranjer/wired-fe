/**
 * Tests for the Report… row of a card's `⋯` menu (decision 27): offered on
 * someone else's post only, and choosing it hands on the `/report` line.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { PostActionsMore } from './PostActionsMore';
import type { PostActionLine, PostActionLines } from './postActionTypes';

/** A row for any post keeps the menu there on your own, and one for the signed-out button. */
const LINES: PostActionLines = {
  copy: { line: '/copy a3', prefill: false },
  report: { line: '/report a3', prefill: false },
};

/** Open the menu of a post, yours when {@link own}; returns the spy the lines go to. */
function openMenu(own: boolean): (line: PostActionLine) => void {
  const onAction = vi.fn<(line: PostActionLine) => void>();
  render(<PostActionsMore label="a3" lines={LINES} onAction={onAction} own={own} />);
  fireEvent.click(screen.getByRole('button', { name: 'More actions for post a3' }));
  return onAction;
}

describe('the Report… row', () => {
  it('runs /report on someone else’s post', () => {
    const onAction = openMenu(false);

    fireEvent.click(screen.getByRole('menuitem', { name: 'Report…' }));

    expect(onAction).toHaveBeenCalledWith({ line: '/report a3', prefill: false });
  });

  it('is not offered on your own post', () => {
    openMenu(true);

    expect(screen.queryByRole('menuitem', { name: 'Report…' })).toBeNull();
  });
});
