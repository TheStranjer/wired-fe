/**
 * The shelf the unsent-draft tests share (WFE-465): the real one over a fresh
 * in-memory backend, and a draft to put on it. Test wiring only.
 */
import { memoryBackend } from './memoryBackend';
import type { DraftShelf, SavedDraft } from '../state/drafts';
import { createDraftShelf } from '../storage/draftShelf';
import { createStore } from '../storage/store';

/** A fresh shelf, stamped by {@link now}; nothing reaches the real storage. */
export function memoryShelf(now?: () => number): DraftShelf {
  return createDraftShelf(createStore('drafts', memoryBackend()), now);
}

/** A kept draft of a new post, with {@link extra} over it. */
export function savedDraft(extra: Partial<SavedDraft> = {}): SavedDraft {
  return {
    context: 'new',
    box: 'composer',
    to: '',
    text: 'half a thought',
    spoiler: '',
    visibility: 'public',
    hadMedia: false,
    savedAt: 0,
    ...extra,
  };
}
