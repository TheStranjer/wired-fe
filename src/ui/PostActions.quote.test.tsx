/**
 * Tests for the quote button of a card's action bar: it shows for a post that
 * may be passed on where the registry hands a quote line, and a press hands
 * that line on.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { type Mock, describe, expect, it, vi } from 'vitest';

import { PostActions } from './PostActions';
import type { PostActionsProps } from './PostActions';
import type { PostActionLine } from './postActionTypes';

const QUOTE: PostActionLine = { line: '/quote a3', prefill: false };

/** Render the bar of a post of `visibility` with `lines`; returns the spy the pressed lines go to. */
function renderBar(
  visibility: PostActionsProps['visibility'],
  lines: PostActionsProps['lines'] = { quote: QUOTE },
): Mock<(line: PostActionLine) => void> {
  const onAction = vi.fn<(line: PostActionLine) => void>();
  render(
    <PostActions
      counts={{ replies: 0, boosts: 0, favourites: 0 }}
      label="a3"
      lines={lines}
      mine={{ boosted: false, favourited: false, bookmarked: false }}
      onAction={onAction}
      own={false}
      picker={{
        data: { custom: [], unicode: [] },
        onOpen: () => undefined,
        onChoose: () => undefined,
      }}
      reactions={[]}
      visibility={visibility}
    />,
  );
  return onAction;
}

/** The quote button, if the bar has one. */
function quoteButton(): HTMLElement | null {
  return screen.queryByRole('button', { name: 'Quote post a3' });
}

describe('the quote button', () => {
  it.each(['public', 'unlisted'] as const)('shows on a %s post', (visibility) => {
    renderBar(visibility);

    expect(quoteButton()).toBeVisible();
    expect(quoteButton()).not.toHaveAttribute('aria-pressed');
  });

  it.each(['private', 'direct', 'local'] as const)('is absent from a %s post', (visibility) => {
    renderBar(visibility);

    expect(quoteButton()).toBeNull();
  });

  it('is absent without a quote line', () => {
    renderBar('public', {});

    expect(quoteButton()).toBeNull();
  });

  it('hands on the quote line when pressed', () => {
    const onAction = renderBar('public');

    fireEvent.click(screen.getByRole('button', { name: 'Quote post a3' }));

    expect(onAction).toHaveBeenCalledExactlyOnceWith(QUOTE);
  });
});
