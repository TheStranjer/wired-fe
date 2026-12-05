/**
 * Tests for the drafts seam (WFE-465): with no provider nothing is kept.
 */
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useShownDrafts } from './DraftShelfContext';
import { savedDraft } from '../test/draftShelf';

describe(useShownDrafts, () => {
  it('lends an empty shelf with no provider', () => {
    const { result, unmount } = renderHook(() => useShownDrafts());
    const shelf = result.current;
    const listener = vi.fn<() => void>();
    const stop = shelf.subscribe(listener);
    shelf.put('k', savedDraft());
    shelf.remove('k', 'new');

    expect(shelf.list('k')).toStrictEqual([]);
    expect(shelf.find('k', 'new')).toBeNull();
    expect(shelf.version()).toBe(0);

    stop();
    unmount();

    expect(listener).not.toHaveBeenCalled();
  });
});
