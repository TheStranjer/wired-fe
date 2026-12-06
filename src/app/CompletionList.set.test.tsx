/**
 * Test that the list `/set replyIn ` opens renders (WFE-483): a row per
 * placement with its description, the current one marked, and the highlighted
 * row's detail in the strip below.
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { WIRED_CAPABILITIES } from '../capabilities/testCapabilities';
import { argumentProvider } from '../commands/argumentProvider';
import { command as set } from '../commands/defs/set';
import { buildRegistry } from '../commands/registry';
import { suggestionView } from '../commands/suggest';
import { initialAppState } from '../state/appState';
import { CompletionList, type CompletionRow } from '../ui/CompletionList';

/** The rows the list shows for {@link text} typed into a default session. */
function rowsFor(text: string): readonly CompletionRow[] {
  const built = buildRegistry([set]);
  if (!built.ok) {
    throw new Error(built.error);
  }
  const provider = argumentProvider(built.value, {
    capabilities: WIRED_CAPABILITIES,
    state: initialAppState(),
  });
  const view = suggestionView({ text, cursor: text.length }, [provider], null);
  return (view?.rows ?? []).map((row) => ({
    label: row.label,
    description: row.description,
    detail: row.detail,
    pick: vi.fn(),
  }));
}

describe('the /set list', () => {
  it('shows each placement described and the current one marked', () => {
    render(
      <CompletionList active={1} id="list" label="Suggestions" rows={rowsFor('/set replyIn ')} />,
    );

    expect(screen.getAllByRole('option')).toHaveLength(5);
    expect(screen.getByRole('option', { name: /float/u })).toHaveTextContent(
      'In a floating window (current)',
    );
    expect(screen.getByRole('option', { name: /here/u })).toHaveTextContent('In the focused pane');
  });

  it('gives a row its detail as a tooltip and the highlighted one in the strip', () => {
    render(
      <CompletionList active={1} id="list" label="Suggestions" rows={rowsFor('/set replyIn ')} />,
    );

    expect(screen.getByRole('option', { name: /vsplit/u })).toHaveAttribute(
      'title',
      expect.stringContaining('side by side'),
    );
    expect(document.getElementById('list-detail')).toHaveTextContent(
      'The window takes the focused pane, as opening always did.',
    );
  });
});
