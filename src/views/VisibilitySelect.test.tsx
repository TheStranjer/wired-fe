/**
 * Tests for the audience picker: the card window's menu button — how it opens,
 * what it offers, what choosing reports and how its name follows the value —
 * and the select of an IRC-line window.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { VisibilitySelect } from './VisibilitySelect';
import type { Visibility } from '../api/schemas/status';
import { GLYPHS } from '../ui/glyphs';

/** What a test may vary. */
type Shown = {
  readonly visibility?: Visibility;
  readonly allowLocal?: boolean;
  readonly lines?: boolean;
  readonly defaultVisibility?: Visibility;
};

/** Renders the picker and returns its change spy. */
function show(shown: Shown = {}): () => void {
  const { visibility = 'public', allowLocal = false, ...rest } = shown;
  const onChange = vi.fn();
  render(
    <VisibilitySelect
      allowLocal={allowLocal}
      fields={{ visibility }}
      onChange={onChange}
      {...rest}
    />,
  );
  return onChange;
}

/** The menu button. */
function button(): HTMLElement {
  return screen.getByRole('button', { name: /^Audience: /u });
}

/** The rows of the open menu named {@link names}, in that order. */
function rows(names: readonly string[]): HTMLElement[] {
  return names.map((name) => screen.getByRole('menuitem', { name }));
}

describe(VisibilitySelect, () => {
  it.each([
    ['public', 'Audience: public', GLYPHS.visibilityPublic],
    ['unlisted', 'Audience: unlisted', GLYPHS.visibilityUnlisted],
    ['private', 'Audience: followers only', GLYPHS.visibilityPrivate],
    ['direct', 'Audience: direct', GLYPHS.visibilityDirect],
  ] as const)('names and draws a %s draft', (visibility, name, path) => {
    show({ visibility, defaultVisibility: 'private' });

    expect(button()).toHaveAccessibleName(name);
    expect(button().querySelector('path')).toHaveAttribute('d', path);
  });

  it('keeps the text glyph for local', () => {
    show({ visibility: 'local', allowLocal: true });

    expect(button()).toHaveAccessibleName('Audience: local only');
    expect(button()).toHaveTextContent('◌');
  });

  it.each(['Enter', 'ArrowDown'])('opens on %s', (key) => {
    show();

    fireEvent.keyDown(button(), { key });

    expect(screen.getByRole('menuitem', { name: 'public' })).toHaveFocus();
  });

  it('opens on click and offers no local audience unless served', () => {
    show();

    fireEvent.click(button());

    expect(screen.getAllByRole('menuitem')).toStrictEqual(
      rows(['public', 'unlisted', 'private', 'direct']),
    );
  });

  it('offers local last when served', () => {
    show({ allowLocal: true });

    fireEvent.click(button());

    expect(screen.getAllByRole('menuitem')).toStrictEqual(
      rows(['public', 'unlisted', 'private', 'direct', 'local']),
    );
    expect(screen.getByRole('menuitem', { name: 'local' })).toHaveTextContent('◌');
  });

  it('reports the chosen audience', () => {
    const onChange = show();
    fireEvent.click(button());

    fireEvent.click(screen.getByRole('menuitem', { name: 'private' }));

    expect(onChange).toHaveBeenCalledExactlyOnceWith({ visibility: 'private' });
  });

  it('is a select in an IRC-line window, reporting only audiences it knows', () => {
    const onChange = show({ lines: true });
    const select = screen.getByRole('combobox', { name: 'Visibility' });

    fireEvent.change(select, { target: { value: 'nobody' } });

    expect(onChange).not.toHaveBeenCalled();

    fireEvent.change(select, { target: { value: 'direct' } });

    expect(onChange).toHaveBeenCalledExactlyOnceWith({ visibility: 'direct' });
  });
});
