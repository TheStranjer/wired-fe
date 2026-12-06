/**
 * Tests for the booster's nick in an IRC row opening the booster's profile
 * (WFE-481): it passes the click on, and a row without a handler leaves the
 * booster plain.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { PostRow } from './PostRow';
import type { PostRowProps } from './PostRow';
import type { ClickModifiers } from '../lib/clickModifiers';

const BASE_PROPS: PostRowProps = {
  label: 'a3',
  date: new Date(2026, 0, 2, 23, 4),
  clockFormat: '24h',
  author: { handle: 'alice', fullHandle: '@alice@m.example', self: false },
  boostedBy: { handle: 'bob', fullHandle: '@bob@m.example' },
  via: null,
  replyTo: null,
  quote: null,
  contentHtml: '<p>present day, present time</p>',
  emojis: [],
  spoilerText: '',
  revealed: false,
  poll: null,
  media: [],
  sensitive: false,
  autoExpand: false,
  visibility: 'public',
  counts: { replies: 0, boosts: 0, favourites: 0 },
  mine: { boosted: false, favourited: false, bookmarked: false },
  reactions: [],
  edited: false,
  selected: false,
  onToggleReveal: vi.fn<() => void>(),
  onSelect: vi.fn<() => void>(),
  onSelectAuthor: vi.fn<() => void>(),
  onPop: vi.fn<() => void>(),
  onContentLink: () => false,
};

describe('the booster in a row', () => {
  it('opens the booster, not the author, from their nick, without selecting', () => {
    const onSelectBooster = vi.fn<(click: ClickModifiers) => void>();
    const onSelect = vi.fn<() => void>();
    render(<PostRow {...BASE_PROPS} onSelect={onSelect} onSelectBooster={onSelectBooster} />);

    fireEvent.click(screen.getByRole('button', { name: '@bob@m.example' }), { ctrlKey: true });

    expect(onSelectBooster).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ ctrlKey: true }),
    );
    expect(BASE_PROPS.onSelectAuthor).not.toHaveBeenCalled();
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('leaves the booster plain without a handler', () => {
    render(<PostRow {...BASE_PROPS} />);

    expect(screen.queryByRole('button', { name: '@bob@m.example' })).toBeNull();
  });
});
