/**
 * Saving and reverting the form: only changes go out, the app state hears the
 * new account, a refusal shows under the form, and picked pictures preview
 * through object URLs that are revoked.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import type { JSX } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { EditProfileWindow } from './EditProfileWindow';
import wired from '../../api/fixtures/profile/wired.json';
import { AppStateProvider, useAppState } from '../../state/StateContext';
import { EDITOR_WINDOW, editorState, serveOwnProfile, serveUpdate } from '../../test/editProfile';

/** What the app state holds after a save: the saved name and the status lines. */
function Probe(): JSX.Element {
  const { savedProfiles, buffers } = useAppState();
  const names = [...savedProfiles.values()].map((account) => account.display_name);
  const lines = buffers.get('status')?.lines ?? [];
  const printed = lines.map((line) => (line.kind === 'system' ? line.text : ''));
  return (
    <div aria-label="probe" role="log">
      {[...names, ...printed].join('|')}
    </div>
  );
}

/** Render the loaded editor, answering its display name box. */
async function show(): Promise<{ readonly name: HTMLElement; readonly unmount: () => void }> {
  serveOwnProfile();
  const { unmount } = render(
    <AppStateProvider initial={editorState()}>
      <EditProfileWindow windowId={EDITOR_WINDOW} />
      <Probe />
    </AppStateProvider>,
  );
  const name = await screen.findByRole('textbox', { name: 'Display name' });
  return { name, unmount };
}

/** Press the button called {@link name}. */
function press(name: string): void {
  fireEvent.click(screen.getByRole('button', { name }));
}

/** Pick {@link files} in the file input labelled {@link label}. */
function pick(label: string, files: readonly File[]): void {
  fireEvent.change(screen.getByLabelText(label), { target: { files } });
}

/** Give jsdom the object URL functions it lacks. */
function objectUrls() {
  const create = vi.fn<(file: Blob) => string>().mockReturnValue('blob:picked');
  const revoke = vi.fn();
  Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke });
  return { create, revoke };
}

describe('saving the profile', () => {
  it('sends only what changed, shows an hourglass and updates the app state', async () => {
    const { name } = await show();
    serveUpdate({ ...wired, display_name: 'Iwakura' });
    const fetched = vi.spyOn(globalThis, 'fetch');

    fireEvent.change(name, { target: { value: 'Iwakura' } });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Approve followers manually' }));
    press('Save');

    expect(screen.getByRole('status')).toHaveTextContent('⌛ Saving…');

    const saved = await screen.findByText('Profile saved.');

    expect(saved).toHaveAttribute('role', 'status');

    const body = fetched.mock.calls[0]?.[1]?.body;

    expect(body instanceof FormData && [...body.entries()]).toStrictEqual([
      ['display_name', 'Iwakura'],
      ['locked', 'true'],
    ]);
    expect(screen.getByLabelText('probe')).toHaveTextContent('Iwakura|Profile saved.');
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it.each([
    [422, 'Note is too long', 'Note is too long'],
    [500, 'Boom', 'HTTP 500: Boom'],
  ])('shows a %i refusal under the form and keeps the edit', async (code, error, shown) => {
    const { name } = await show();
    serveUpdate({ error }, code);

    fireEvent.change(name, { target: { value: 'Iwakura' } });
    press('Save');

    const refusal = await screen.findByRole('alert');

    expect(refusal).toHaveTextContent(shown);
    expect(name).toHaveValue('Iwakura');

    fireEvent.change(name, { target: { value: 'Iwakur' } });

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('reverts to the loaded values', async () => {
    const { name } = await show();
    objectUrls();

    fireEvent.change(name, { target: { value: 'Iwakura' } });
    pick('Header', [new File(['h'], 'h.png', { type: 'image/png' })]);
    press('Revert');

    expect(name).toHaveValue('Lain');
    expect(screen.getByRole('img', { name: 'Header preview' })).toHaveAttribute(
      'src',
      'https://wired.example/images/banner.png',
    );
    expect(screen.getByRole('button', { name: 'Revert' })).toBeDisabled();
  });

  it('previews a picked picture and revokes its URL on unmount', async () => {
    const { unmount } = await show();
    const { create, revoke } = objectUrls();
    const file = new File(['a'], 'a.png', { type: 'image/png' });

    expect(screen.getByLabelText('Avatar')).toHaveAttribute('accept', 'image/*');

    pick('Avatar', [file]);

    expect(create).toHaveBeenCalledExactlyOnceWith(file);
    expect(screen.getByRole('img', { name: 'Avatar preview' })).toHaveAttribute(
      'src',
      'blob:picked',
    );
    expect(revoke).not.toHaveBeenCalled();

    unmount();

    expect(revoke).toHaveBeenCalledExactlyOnceWith('blob:picked');
  });

  it('goes back to the server’s picture when the pick is cleared', async () => {
    await show();
    const { revoke } = objectUrls();

    pick('Avatar', [new File(['a'], 'a.png', { type: 'image/png' })]);
    pick('Avatar', []);

    expect(revoke).toHaveBeenCalledExactlyOnceWith('blob:picked');
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it('flips the bot and discoverable boxes', async () => {
    await show();

    fireEvent.click(screen.getByRole('checkbox', { name: 'This is a bot account' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'List this account in directories' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Bio' }), { target: { value: 'hi' } });

    expect(screen.getByRole('checkbox', { name: 'This is a bot account' })).toBeChecked();
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
  });
});
