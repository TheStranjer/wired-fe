/**
 * Tests for a docked box's draft (WFE-465) where the box has nobody to keep
 * it for: a signed-out account restores and saves nothing.
 */
import { act, renderHook } from '@testing-library/react';
import type { JSX, ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

import { DraftShelfProvider } from './DraftShelfContext';
import { useBoxDraft } from './useBoxDraft';
import { anonKey } from '../state/anonAccount';
import type { ComposerFields } from '../state/draft';
import { memoryShelf, savedDraft } from '../test/draftShelf';

const KEY = anonKey('https://wired.example');
const OPENED: ComposerFields = { text: '', spoiler: '', visibility: 'public' };

describe(useBoxDraft, () => {
  it('neither restores nor saves for a signed-out account', () => {
    const shelf = memoryShelf();
    shelf.put(KEY, savedDraft({ context: 'reply:5' }));
    const wrapper = ({ children }: { readonly children: ReactNode }): JSX.Element => (
      <DraftShelfProvider shelf={shelf}>{children}</DraftShelfProvider>
    );
    const spec = {
      accountKey: KEY,
      context: 'reply:5',
      box: 'thread' as const,
      to: '',
      opened: OPENED,
      mediaCount: 0,
    };
    const { result, unmount } = renderHook(() => useBoxDraft(spec), { wrapper });

    expect(result.current.fields).toStrictEqual(OPENED);
    expect(result.current.restored).toBeNull();

    act(() => {
      result.current.setFields({ ...OPENED, text: 'passing through' });
    });
    unmount();

    expect(shelf.list(KEY).map((draft) => draft.text)).toStrictEqual(['half a thought']);
  });
});
