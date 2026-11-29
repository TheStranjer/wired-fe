/**
 * Tests for the reactions under a Matrix room line (WFE-386): a chip per emoji
 * drawn by the fedi reaction chip, the reader's own pressed, a click handed on
 * with the event and the own reaction, the picker's button where the registry
 * has `/react`, and nothing for a line without reactions or a deleted one.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { MatrixLineView } from './MatrixLineView';
import { PostActionsProvider } from './PostActionsContext';
import type { MatrixLine } from '../matrix/lines/types';
import type { Density } from '../state/settings';
import { AppStateProvider } from '../state/StateContext';
import type { PostActionLines } from '../ui/postActionTypes';

/** A text line from Bob with a thumbs-up from two people (one is the reader) and a flame from one. */
const LINE: MatrixLine = {
  eventId: '$1',
  variant: 'text',
  sender: { userId: '@bob:wired.example', name: 'Bob' },
  ts: Date.UTC(2026, 0, 2, 23, 4),
  isOwn: false,
  pending: false,
  failed: false,
  redacted: false,
  edited: false,
  text: 'present day',
  unsafeHtml: null,
  replyTo: null,
  reactions: [
    {
      key: '👍',
      count: 2,
      userIds: ['@bob:wired.example', '@lain:wired.example'],
      ownEventId: '$r',
    },
    { key: '🔥', count: 1, userIds: ['@bob:wired.example'], ownEventId: null },
  ],
};

/** The action lines of a registry that has `/react` and opens the picker. */
const WITH_REACT: PostActionLines = {
  react: { line: '/react a3', prefill: false, picker: true },
};

/** What {@link show} takes besides the line. */
type Options = {
  readonly density?: Density;
  readonly label?: string;
  readonly lines?: PostActionLines;
};

/** Draws {@link line}, handing clicks to the returned spy. */
function show(line: Partial<MatrixLine>, options: Options = {}): ReturnType<typeof vi.fn> {
  const onReact = vi.fn();
  render(
    <AppStateProvider>
      <PostActionsProvider actions={{ linesFor: () => options.lines ?? {}, run: vi.fn() }}>
        <MatrixLineView
          accountKey={null}
          clockFormat="24h"
          density={options.density ?? 'lines'}
          label={options.label ?? null}
          line={{ ...LINE, ...line }}
          onJump={vi.fn()}
          onReact={onReact}
          reply={null}
        />
      </PostActionsProvider>
    </AppStateProvider>,
  );
  return onReact;
}

describe('the reactions under a Matrix line', () => {
  it('draws one chip per emoji, named by the fedi chip, with the reader own marked pressed', () => {
    show({});

    expect(screen.getByRole('group', { name: 'Reactions' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '👍, 2 reactions' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: '🔥, 1 reaction' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('hands a click on a chip on with the message, the emoji and the own reaction event', () => {
    const onReact = show({});

    fireEvent.click(screen.getByRole('button', { name: '👍, 2 reactions' }));
    fireEvent.click(screen.getByRole('button', { name: '🔥, 1 reaction' }));

    expect(onReact).toHaveBeenNthCalledWith(1, { eventId: '$1', key: '👍', ownEventId: '$r' });
    expect(onReact).toHaveBeenNthCalledWith(2, { eventId: '$1', key: '🔥', ownEventId: null });
  });

  it('shows the label of the line and the button that opens the picker', () => {
    show({}, { label: 'a3', lines: WITH_REACT });

    expect(screen.getByText('[a3]')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'React to post a3' })).toHaveAttribute(
      'aria-haspopup',
      'dialog',
    );
  });

  it('offers the picker on a card even with no reactions yet', () => {
    show({ reactions: [] }, { label: 'a3', lines: WITH_REACT, density: 'cards' });

    expect(screen.getByRole('button', { name: 'React to post a3' })).toBeInTheDocument();
  });

  it('draws nothing for a line without reactions in IRC density', () => {
    show({ reactions: [] }, { label: 'a3', lines: WITH_REACT });

    expect(screen.queryByRole('group')).toBeNull();
  });

  it('draws no reactions on a deleted message', () => {
    show({ redacted: true, text: '' });

    expect(screen.queryByRole('group')).toBeNull();
  });

  it('draws no picker button on a line that has no label', () => {
    show({}, { lines: WITH_REACT });

    expect(screen.queryByRole('button', { name: /React to post/u })).toBeNull();
  });
});
