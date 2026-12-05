/**
 * The edit-profile window: prefill from the plain source values, counters,
 * field rows capped at the instance's maximum, and its load states.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { EditProfileWindow } from './EditProfileWindow';
import { capabilitiesOn } from '../../capabilities/testCapabilities';
import type { AppState } from '../../state/appState';
import { AppStateProvider } from '../../state/StateContext';
import { EDIT_ORIGIN, EDITOR_WINDOW, editorState, serveOwnProfile } from '../../test/editProfile';

/** Render the editor over {@link state}. */
function show(state: AppState = editorState(), id = EDITOR_WINDOW): void {
  render(
    <AppStateProvider initial={state}>
      <EditProfileWindow windowId={id} />
    </AppStateProvider>,
  );
}

/** The textbox called {@link name}, once the form is there. */
async function box(name: string): Promise<HTMLElement> {
  return await screen.findByRole('textbox', { name });
}

describe(EditProfileWindow, () => {
  it('prefills from the source values, not the HTML', async () => {
    serveOwnProfile();
    show();

    expect(screen.getByRole('status')).toHaveTextContent('Loading your profile…');

    const name = await box('Display name');

    expect(name).toHaveValue('Lain');
    expect(screen.getByRole('textbox', { name: 'Bio' })).toHaveValue('present **day**');
    expect(screen.getByRole('textbox', { name: 'Field 1 value' })).toHaveValue(
      'https://lain.example',
    );
  });

  it('prefills the boxes and the avatar, with nothing to save yet', async () => {
    serveOwnProfile();
    show();

    await box('Bio');

    expect(screen.getByRole('checkbox', { name: 'Approve followers manually' })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'This is a bot account' })).not.toBeChecked();
    expect(
      screen.getByRole('checkbox', { name: 'List this account in directories' }),
    ).toBeChecked();
    expect(screen.getByRole('img', { name: 'Avatar preview' })).toHaveAttribute(
      'src',
      'https://wired.example/images/avi.png',
    );
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it('counts the name and the bio', async () => {
    serveOwnProfile();
    show();

    const name = await box('Display name');

    expect(name).toHaveAccessibleDescription('4/30');
    expect(screen.getByRole('textbox', { name: 'Bio' })).toHaveAccessibleDescription('15/500');

    fireEvent.change(name, { target: { value: 'x'.repeat(31) } });

    expect(name).toHaveAccessibleDescription('31/30');
  });

  it('adds and removes field rows up to the instance’s maximum', async () => {
    serveOwnProfile();
    const capabilities = {
      ...capabilitiesOn('wired', []),
      profileLimits: {
        maxFields: 2,
        nameLength: 8,
        valueLength: 9,
        bioLength: 10,
        displayNameLength: 40,
      },
    };
    show(
      editorState([
        { type: 'profile', profile: { origin: EDIT_ORIGIN, title: 'w', capabilities } },
      ]),
    );

    const bio = await box('Bio');

    expect(bio).toHaveAccessibleDescription('15/10');

    const add = screen.getByRole('button', { name: 'Add field' });
    fireEvent.click(add);
    fireEvent.change(screen.getByRole('textbox', { name: 'Field 2 name' }), {
      target: { value: 'two' },
    });
    fireEvent.change(screen.getByRole('textbox', { name: 'Field 2 value' }), {
      target: { value: '2' },
    });

    expect(add).toBeDisabled();
    expect(screen.getByRole('textbox', { name: 'Field 2 name' })).toHaveAttribute('maxlength', '8');

    fireEvent.click(screen.getByRole('button', { name: 'Remove field 1' }));

    expect(screen.getByRole('textbox', { name: 'Field 1 name' })).toHaveValue('two');
    expect(add).toBeEnabled();
  });

  it('offers no discoverable box where the server reports none', async () => {
    serveOwnProfile({ source: { note: '', fields: [] } });
    show();

    await box('Bio');

    expect(
      screen.queryByRole('checkbox', { name: 'List this account in directories' }),
    ).not.toBeInTheDocument();
  });

  it('says why the profile never arrived', async () => {
    serveOwnProfile({ id: 7 });
    show();

    const refusal = await screen.findByRole('alert');

    expect(refusal).toHaveTextContent('Unexpected response');
  });

  it('drops the load when closed before the profile arrives', async () => {
    serveOwnProfile();
    const fetched = vi.spyOn(globalThis, 'fetch');
    const { unmount } = render(
      <AppStateProvider initial={editorState()}>
        <EditProfileWindow windowId={EDITOR_WINDOW} />
      </AppStateProvider>,
    );

    unmount();
    await vi.waitFor(() => {
      expect(fetched).toHaveBeenCalledTimes(1);
    });
    await Promise.allSettled(
      fetched.mock.results.map(async (call) => {
        await call.value;
      }),
    );

    expect(fetched.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
  });

  it('asks nothing for a window with no signed-in account', () => {
    show(editorState(), 'editProfile:never:opened');

    expect(screen.getByText('Sign in to edit this profile.')).toBeInTheDocument();
  });
});
