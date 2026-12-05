/**
 * Tests for the start menu's "Drafts" row (WFE-465).
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { StartMenu } from './StartMenu';
import { AppStateProvider } from '../state/StateContext';
import type { PostActionLine } from '../ui/postActionTypes';
import { PostActionsProvider } from '../views/PostActionsContext';

describe('the start menu’s Drafts row', () => {
  it('runs /float drafts', () => {
    const run = vi.fn<(line: PostActionLine) => void>();
    render(
      <AppStateProvider>
        <PostActionsProvider actions={{ linesFor: () => ({}), run }}>
          <StartMenu />
        </PostActionsProvider>
      </AppStateProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: '[≡ wired] start menu' }));
    fireEvent.click(screen.getByRole('button', { name: 'Drafts' }));

    expect(run).toHaveBeenCalledWith(expect.objectContaining({ line: '/float drafts' }));
  });
});
