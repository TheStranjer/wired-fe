/**
 * Tests for the avatar and the display name of a post card as buttons to the
 * author's profile (WFE-481): they pass the click's modifiers on, leave the
 * card unselected and unpopped, carry an accessible name, and the booster's
 * picture and nick open the booster.
 */
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { AVATAR, renderCard } from './postCardHarness';
import type { ClickModifiers } from '../lib/clickModifiers';

const OPEN_ALICE = 'Open profile of @alice@m.example';
const OPEN_ALICE_NAME = 'Open profile of Alice (@alice@m.example)';
const BOOSTED = { handle: 'bob', fullHandle: '@bob@m.example', avatar: AVATAR };

describe('the author’s avatar and name on a card', () => {
  it('gives the avatar and the name a button each, named by the handle', () => {
    renderCard();

    expect(screen.getByRole('button', { name: OPEN_ALICE })).toBeVisible();
    expect(screen.getByRole('button', { name: OPEN_ALICE_NAME })).toBeVisible();
  });

  it('opens the author from the avatar with the click, without selecting', () => {
    const { onSelect, onSelectAuthor } = renderCard();

    fireEvent.click(screen.getByRole('img', { name: 'Avatar of @alice@m.example' }), {
      ctrlKey: true,
    });

    expect(onSelectAuthor).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ ctrlKey: true, button: 0 }),
    );
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('opens the author from the display name with the click, without selecting', () => {
    const { onSelect, onSelectAuthor } = renderCard();

    fireEvent.click(screen.getByText('Alice'), { shiftKey: true });

    expect(onSelectAuthor).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ shiftKey: true }),
    );
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('opens the author on a middle click of the avatar', () => {
    const { onSelectAuthor } = renderCard();

    fireEvent(
      screen.getByRole('img', { name: 'Avatar of @alice@m.example' }),
      new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 }),
    );

    expect(onSelectAuthor).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ button: 1 }));
  });

  it('ignores the other auxiliary buttons', () => {
    const { onSelectAuthor } = renderCard();

    fireEvent(
      screen.getByText('Alice'),
      new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 2 }),
    );

    expect(onSelectAuthor).not.toHaveBeenCalled();
  });

  it('does not pop the post on a double-click of the avatar or the name', () => {
    const onPop = vi.fn<() => void>();
    renderCard({ onPop });

    fireEvent.doubleClick(screen.getByRole('img', { name: 'Avatar of @alice@m.example' }));
    fireEvent.doubleClick(screen.getByText('Alice'));

    expect(onPop).not.toHaveBeenCalled();
  });

  it('leaves a text-only card with just the name button', () => {
    renderCard({ showAvatar: false });

    expect(screen.queryByRole('button', { name: OPEN_ALICE })).toBeNull();
    expect(screen.getByRole('button', { name: OPEN_ALICE_NAME })).toBeVisible();
  });

  it('leaves a chat bubble without the avatar button', () => {
    renderCard({ chat: { own: false, collapsed: false } });

    expect(screen.queryByRole('button', { name: OPEN_ALICE })).toBeNull();
    expect(screen.getAllByRole('button', { name: /^Open profile of/u })).toHaveLength(1);
  });
});

describe('the booster on a card', () => {
  it('opens the booster from their avatar, not the author', () => {
    const onSelectBooster = vi.fn<(click: ClickModifiers) => void>();
    const { onSelectAuthor, onSelect } = renderCard({ boostedBy: BOOSTED, onSelectBooster });

    fireEvent.click(screen.getByRole('button', { name: 'Open profile of @bob@m.example' }), {
      ctrlKey: true,
    });

    expect(onSelectBooster).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ ctrlKey: true }),
    );
    expect(onSelectAuthor).not.toHaveBeenCalled();
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('opens the booster from their nick', () => {
    const onSelectBooster = vi.fn<(click: ClickModifiers) => void>();
    renderCard({ boostedBy: BOOSTED, onSelectBooster });

    fireEvent.click(screen.getByRole('button', { name: '@bob@m.example' }));

    expect(onSelectBooster).toHaveBeenCalledTimes(1);
  });

  it('leaves the booster plain without a way to open them', () => {
    renderCard({ boostedBy: BOOSTED });

    expect(screen.queryByRole('button', { name: '@bob@m.example' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Open profile of @bob@m.example' })).toBeNull();
  });
});
