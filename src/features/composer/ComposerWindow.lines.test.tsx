/**
 * Tests that a composer window follows its density (decision 20): one drawing
 * IRC lines keeps the text controls and the audience select.
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { openedComposer } from './composerSession';
import { ComposerWindow } from './ComposerWindow';
import { AppStateProvider } from '../../state/StateContext';

describe('the composer window drawing lines', () => {
  it('reads its controls as text', () => {
    const state = openedComposer([{ type: 'settings', settings: { density: 'lines' } }]);

    render(
      <AppStateProvider initial={state}>
        <ComposerWindow windowId={state.windows.activeId} />
      </AppStateProvider>,
    );

    expect(screen.getByRole('button', { name: '[ send ]' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Attach media' })).toHaveTextContent('[ 📎 attach ]');
    expect(screen.getByRole('combobox', { name: 'Visibility' })).toBeInTheDocument();
  });
});
