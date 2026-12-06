/**
 * Tests for the drafts on disk (WFE-465): the round trip, the corrupt entry
 * dropped alone, the 50-per-account cap, the 30-day age and the listeners.
 */
import { describe, expect, it, vi } from 'vitest';

import { MAX_DRAFTS, createDraftShelf } from './draftShelf';
import { createStore } from './store';
import { savedDraft } from '../test/draftShelf';
import { memoryBackend } from '../test/memoryBackend';

const KEY = 'https://wired.example#1';
const DAY = 24 * 60 * 60 * 1000;
const NOW = 100 * DAY;

describe(createDraftShelf, () => {
  it('keeps a draft across shelves, stamped with the time, newest first', () => {
    const store = createStore('drafts', memoryBackend());
    let now = NOW;
    const shelf = createDraftShelf(store, () => now);
    const poll = { options: ['a', 'b'], expiresIn: 3600, multiple: false, hideTotals: true };
    shelf.put(KEY, savedDraft({ poll, language: 'de' }));
    now += 1000;
    shelf.put(KEY, savedDraft({ context: 'reply:5', to: 'alice' }));
    const again = createDraftShelf(store, () => now);

    expect(again.list(KEY).map((draft) => draft.context)).toStrictEqual(['reply:5', 'new']);
    expect(again.find(KEY, 'new')).toStrictEqual(
      savedDraft({ poll, language: 'de', savedAt: NOW }),
    );
    expect(again.find(KEY, 'quote:5')).toBeNull();
    expect(again.list('other')).toStrictEqual([]);
  });

  it('keeps the recipients, and still loads an old save without them', () => {
    const store = createStore('drafts', memoryBackend());
    store.set(KEY, [
      savedDraft({ context: 'reply:5', savedAt: NOW }),
      savedDraft({ savedAt: NOW }),
    ]);
    const shelf = createDraftShelf(store, () => NOW);
    shelf.put(
      KEY,
      savedDraft({
        recipients: { all: ['lain', 'alice@other.example'], addressed: ['lain'] },
      }),
    );

    expect(shelf.find(KEY, 'new')?.recipients).toStrictEqual({
      all: ['lain', 'alice@other.example'],
      addressed: ['lain'],
    });
    expect(shelf.find(KEY, 'reply:5')).toStrictEqual(
      savedDraft({ context: 'reply:5', savedAt: NOW }),
    );
  });

  it('overwrites the draft of the same context', () => {
    const shelf = createDraftShelf(createStore('drafts', memoryBackend()));
    shelf.put(KEY, savedDraft({ text: 'first' }));
    shelf.put(KEY, savedDraft({ text: 'second' }));

    expect(shelf.list(KEY).map((draft) => draft.text)).toStrictEqual(['second']);
  });

  it('drops a corrupt entry and keeps the rest', () => {
    const store = createStore('drafts', memoryBackend());
    store.set(KEY, [{ context: 7 }, savedDraft({ savedAt: NOW }), 'junk']);
    const shelf = createDraftShelf(store, () => NOW);

    expect(shelf.list(KEY)).toStrictEqual([savedDraft({ savedAt: NOW })]);
  });

  it('drops the oldest past the cap', () => {
    let now = NOW;
    const shelf = createDraftShelf(createStore('drafts', memoryBackend()), () => now);
    for (let index = 0; index <= MAX_DRAFTS; index += 1) {
      now += 1;
      shelf.put(KEY, savedDraft({ context: `reply:${String(index)}` }));
    }

    expect(shelf.list(KEY)).toHaveLength(50);
    expect(shelf.find(KEY, 'reply:0')).toBeNull();
    expect(shelf.find(KEY, 'reply:50')).not.toBeNull();
  });

  it('drops a draft older than 30 days on load', () => {
    const store = createStore('drafts', memoryBackend());
    store.set(KEY, [
      savedDraft({ context: 'new', savedAt: NOW - 31 * DAY }),
      savedDraft({ context: 'reply:5', savedAt: NOW - 29 * DAY }),
    ]);
    const shelf = createDraftShelf(store, () => NOW);

    expect(shelf.list(KEY).map((draft) => draft.context)).toStrictEqual(['reply:5']);
  });

  it('tells its listeners of changes until they leave, and only of real ones', () => {
    const shelf = createDraftShelf(createStore('drafts', memoryBackend()));
    const listener = vi.fn<() => void>();
    const stop = shelf.subscribe(listener);
    shelf.put(KEY, savedDraft());
    shelf.remove(KEY, 'reply:5');
    shelf.remove(null, 'new');
    shelf.remove(KEY, 'new');

    expect(listener).toHaveBeenCalledTimes(2);
    expect(shelf.version()).toBe(2);
    expect(shelf.list(KEY)).toStrictEqual([]);
    expect(shelf.find(null, 'new')).toBeNull();

    stop();
    shelf.put(KEY, savedDraft());

    expect(listener).toHaveBeenCalledTimes(2);
  });
});
