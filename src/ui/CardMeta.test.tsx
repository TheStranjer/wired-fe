/**
 * Tests for a card's pressable tallies and its `⋯` → Who rows (WFE-458): the
 * accessible names, the line each press hands on, and plain pieces where there
 * is no command.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { PostActionLine, PostActionLines } from './postActionTypes';
import { renderCard } from './postCardHarness';
import { PostMeta } from './PostMeta';

function line(text: string): PostActionLine {
  return { line: text, prefill: false };
}

const LINES: PostActionLines = {
  thread: line('/thread a3'),
  whoFavs: line('/who a3 favs'),
  whoBoosts: line('/who a3 boosts'),
  whoReactions: line('/who a3 reactions'),
};

const COUNTS = { replies: 2, boosts: 1, favourites: 3 };
const REACTIONS = [{ name: '🔥', count: 2, me: false, url: null }];

describe('the tallies of a card', () => {
  it.each([
    ['See the thread, 2 replies', '↩2', '/thread a3'],
    ['See who boosted, 1 person', '⟳1', '/who a3 boosts'],
    ['See who favourited, 3 people', '★3', '/who a3 favs'],
    ['See who reacted with 🔥, 2 people', '🔥2', '/who a3 reactions'],
  ])('has a button %s that runs its line', (name, text, ran) => {
    const onAction = vi.fn<(action: PostActionLine) => void>();
    const { onSelect } = renderCard({
      counts: COUNTS,
      reactions: REACTIONS,
      actionLines: LINES,
      onAction,
    });
    const button = screen.getByRole('button', { name });

    expect(button).toHaveTextContent(text);

    fireEvent.click(button);

    expect(onAction).toHaveBeenCalledExactlyOnceWith(line(ran));
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('shows no counters and no buttons without the commands', () => {
    const { view } = renderCard({ counts: COUNTS, reactions: REACTIONS });

    expect(view.container.textContent).not.toContain('★3');
    expect(screen.queryByRole('button', { name: /^See /u })).toBeNull();
  });

  it('keeps the title of the viewer’s own mark on its button', () => {
    render(
      <PostMeta
        actions={{ boosts: vi.fn<() => void>() }}
        counts={COUNTS}
        edited={false}
        mine={{ boosted: true, favourited: true, bookmarked: false }}
        reactions={[]}
        visibility="public"
      />,
    );

    expect(screen.getByRole('button', { name: 'See who boosted, 1 person' })).toHaveAttribute(
      'title',
      'you boosted this',
    );
    expect(screen.getByTitle('you favourited this')).toHaveTextContent('★3');
  });
});

describe('the ⋯ rows about who engaged', () => {
  it.each([
    ['Who favourited', '/who a3 favs'],
    ['Who boosted', '/who a3 boosts'],
    ['Who reacted', '/who a3 reactions'],
  ])('%s runs its line', (row, ran) => {
    const onAction = vi.fn<(action: PostActionLine) => void>();
    renderCard({ actionLines: LINES, onAction });

    fireEvent.click(screen.getByRole('button', { name: 'More actions for post a3' }));
    fireEvent.click(screen.getByRole('menuitem', { name: row }));

    expect(onAction).toHaveBeenCalledExactlyOnceWith(line(ran));
  });
});
