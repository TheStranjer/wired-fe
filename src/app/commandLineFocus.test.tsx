/**
 * Tests for handing the keyboard to the command line: only when nothing holds
 * focus, and nothing happens while the page has no command line.
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { focusCommandLine } from './commandLineFocus';

/** A command line next to another field. */
function Fields() {
  return (
    <>
      <input aria-label="Command line" type="text" />
      <input aria-label="Other" type="text" />
    </>
  );
}

describe(focusCommandLine, () => {
  it('focuses the command line when nothing holds focus', () => {
    render(<Fields />);

    focusCommandLine();

    expect(screen.getByRole('textbox', { name: 'Command line' })).toHaveFocus();
  });

  it('leaves focus where it is', () => {
    render(<Fields />);
    screen.getByRole('textbox', { name: 'Other' }).focus();

    focusCommandLine();

    expect(screen.getByRole('textbox', { name: 'Other' })).toHaveFocus();
  });

  it('does nothing without a command line', () => {
    focusCommandLine();

    expect(document.body).toHaveFocus();
  });
});
