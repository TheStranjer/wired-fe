/**
 * The scrobble form: which fields refuse Send and say why, the audiences it
 * offers, and that it names its account's window or says to sign in.
 */
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ScrobbleWindow } from './ScrobbleWindow';
import { WIRED_CAPABILITIES } from '../../capabilities/testCapabilities';
import { AppStateProvider } from '../../state/StateContext';
import { SCROBBLE_WINDOW, scrobbleState } from '../../test/scrobble';

/** Draw the window over a state with the default audience {@link defaultVisibility}. */
function show(defaultVisibility: 'local' | 'unlisted' = 'unlisted'): void {
  const state = scrobbleState(WIRED_CAPABILITIES, [
    { type: 'settings', settings: { defaultVisibility } },
  ]);
  render(
    <AppStateProvider initial={state}>
      <ScrobbleWindow windowId={SCROBBLE_WINDOW} />
    </AppStateProvider>,
  );
}

/** The text input labelled {@link name}. */
function field(name: string): HTMLElement {
  return screen.getByRole('textbox', { name });
}

/** Type {@link value} into the field labelled {@link name}. */
function type(name: string, value: string): void {
  fireEvent.change(field(name), { target: { value } });
}

/** The Send button. */
function send(): HTMLElement {
  return screen.getByRole('button', { name: 'Send' });
}

describe(ScrobbleWindow, () => {
  it('keeps Send off until there is a title', () => {
    show();

    expect(send()).toBeDisabled();

    type('Title', '   ');

    expect(send()).toBeDisabled();

    type('Title', 'Duvet');

    expect(send()).toBeEnabled();
  });

  it('shows no counter up to 200 characters', () => {
    show();

    type('Title', 'a'.repeat(200));

    expect(screen.queryByText('200/255')).not.toBeInTheDocument();
  });

  it('counts a long title and refuses one over 255 characters', () => {
    show();

    type('Title', 'a'.repeat(201));

    expect(field('Title')).toHaveAccessibleDescription('201/255');
    expect(field('Title')).toHaveAttribute('aria-invalid', 'false');
    expect(send()).toBeEnabled();

    type('Title', 'a'.repeat(256));

    expect(field('Title')).toHaveAttribute('aria-invalid', 'true');
    expect(send()).toBeDisabled();
  });

  it.each([
    ['90', true],
    ['3:45', true],
    ['1:02:03', true],
    ['', true],
    ['3:60', false],
    ['0:09', false],
    ['three', false],
  ])('reads the length %j', (length, valid) => {
    show();
    type('Title', 'Duvet');
    type('Length', length);

    expect(field('Length')).toHaveAttribute('placeholder', '3:45');
    expect(field('Length')).toHaveAttribute('aria-invalid', String(!valid));
    expect(screen.queryByText('Use ss, m:ss or h:mm:ss, at least 0:10.') === null).toBe(valid);
    expect(send().hasAttribute('disabled')).toBe(!valid);
  });

  it('says what is wrong with a link', () => {
    show();
    type('Title', 'Duvet');
    type('Link', 'music.example');

    expect(field('Link')).toHaveAccessibleDescription('A link starts with http:// or https://');
    expect(send()).toBeDisabled();

    type('Link', 'https://music.example');

    expect(field('Link')).not.toHaveAccessibleDescription();
    expect(send()).toBeEnabled();
  });

  it('offers every audience but local, starting at the default', () => {
    show();
    const select = screen.getByRole('combobox', { name: 'Visibility' });

    expect(select).toHaveValue('unlisted');
    expect(
      within(select)
        .getAllByRole('option')
        .map((option) => option.getAttribute('value')),
    ).toStrictEqual(['public', 'unlisted', 'private', 'direct']);

    fireEvent.change(select, { target: { value: 'private' } });

    expect(select).toHaveValue('private');
  });

  it('starts public when the default is local', () => {
    show('local');

    expect(screen.getByRole('combobox', { name: 'Visibility' })).toHaveValue('public');
  });

  it('sends nothing on Ctrl+Enter while it may not, or on a bare Enter', () => {
    const fetched = vi.spyOn(globalThis, 'fetch');
    show();

    fireEvent.keyDown(field('Title'), { key: 'Enter', ctrlKey: true });
    type('Title', 'Duvet');
    fireEvent.keyDown(field('Title'), { key: 'Enter' });
    fireEvent.keyDown(field('Title'), { key: 'a', ctrlKey: true });

    expect(fetched).not.toHaveBeenCalled();
  });

  it('says to sign in when its window has no account', () => {
    render(
      <AppStateProvider initial={scrobbleState(WIRED_CAPABILITIES)}>
        <ScrobbleWindow windowId="gone" />
      </AppStateProvider>,
    );

    expect(screen.getByText('Sign in to scrobble.')).toBeInTheDocument();
  });
});
