/**
 * Tests for a draft saved by WFE-476, whose `recipients` was one list of accts
 * (WFE-477): it still loads, the list standing for both everyone answered and
 * everyone addressed.
 */
import { describe, expect, it } from 'vitest';

import { createDraftShelf } from './draftShelf';
import { createStore } from './store';
import { savedDraft } from '../test/draftShelf';
import { memoryBackend } from '../test/memoryBackend';

const KEY = 'https://wired.example#1';
const NOW = 100 * 24 * 60 * 60 * 1000;

describe('a draft saved with the first recipients shape', () => {
  it('loads with the list as both all and addressed', () => {
    const store = createStore('drafts', memoryBackend());
    store.set(KEY, [{ ...savedDraft({ savedAt: NOW }), recipients: ['lain', 'alice'] }]);

    const shelf = createDraftShelf(store, () => NOW);

    expect(shelf.find(KEY, 'new')?.recipients).toStrictEqual({
      all: ['lain', 'alice'],
      addressed: ['lain', 'alice'],
    });
  });

  it('drops a draft whose recipients are neither shape', () => {
    const store = createStore('drafts', memoryBackend());
    store.set(KEY, [{ ...savedDraft({ savedAt: NOW }), recipients: { all: 'lain' } }]);

    expect(createDraftShelf(store, () => NOW).list(KEY)).toStrictEqual([]);
  });
});
