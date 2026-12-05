/**
 * The scrobble form as the track lookup tests reach it: its fields by label,
 * typing into them, and pressing Look up.
 */
import { fireEvent, screen } from '@testing-library/react';

/** The text input labelled {@link name}. */
export function field(name: string): HTMLElement {
  return screen.getByRole('textbox', { name });
}

/** Type {@link value} into the field labelled {@link name}. */
export function type(name: string, value: string): void {
  fireEvent.change(field(name), { target: { value } });
}

/** The Look up button. */
export function button(): HTMLElement {
  return screen.getByRole('button', { name: 'Look up' });
}

/** Type {@link link}, a YouTube video unless said, and press Look up. */
export function lookUp(link = 'https://youtu.be/dQw4w9WgXcQ'): void {
  type('Link', link);
  fireEvent.click(button());
}
