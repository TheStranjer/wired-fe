/**
 * The start menu's Edit profile row: there while someone is signed in, running
 * `/profile edit` as a float.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { StartMenu } from './StartMenu';
import { appReducer } from '../state/reducer';
import { AppStateProvider } from '../state/StateContext';
import { editorState } from '../test/editProfile';
import type { PostActionLine } from '../ui/postActionTypes';
import { PostActionsProvider } from '../views/PostActionsContext';

describe('the start menu’s Edit profile row', () => {
  it('runs /profile edit as a float', () => {
    const run = vi.fn<(line: PostActionLine) => void>();
    render(
      <AppStateProvider initial={appReducer(editorState(), { type: 'startMenu', open: true })}>
        <PostActionsProvider actions={{ linesFor: () => ({}), run }}>
          <StartMenu />
        </PostActionsProvider>
      </AppStateProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Edit profile' }));

    expect(run).toHaveBeenCalledExactlyOnceWith({
      line: '/profile edit --in float',
      prefill: false,
    });
  });
});
