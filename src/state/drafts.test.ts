/**
 * Tests for the pure rules of unsent drafts (WFE-465): the context of each
 * target, what is worth saving, and what leaving a box does.
 */
import { describe, expect, it } from 'vitest';

import type { DraftFields } from './boxMemory';
import type { ComposerFields } from './draft';
import {
  type BoxSnapshot,
  composerAddressee,
  composerTarget,
  draftContext,
  draftFields,
  keepBox,
  parseDraftContext,
  worthSaving,
} from './drafts';
import { memoryShelf, savedDraft } from '../test/draftShelf';
import { status } from '../test/fixtures';

const BLANK: DraftFields = { text: '', spoiler: '', visibility: 'public' };
const PREFILL: DraftFields = { ...BLANK, text: '@alice ' };
const POLL = { options: ['a', 'b'], expiresIn: 3600, multiple: false };
const BOUND = { status: status('5'), accountKey: 'k' };

/** A box left with {@link extra} over an untouched blank one. */
function box(extra: Partial<BoxSnapshot> = {}): BoxSnapshot {
  return {
    accountKey: 'k',
    context: 'new',
    box: 'composer',
    to: '',
    fields: BLANK,
    opened: BLANK,
    engaged: false,
    hadMedia: false,
    ...extra,
  };
}

describe('draft contexts', () => {
  it.each([
    [{ kind: 'new' } as const, 'new'],
    [{ kind: 'reply', id: '5' } as const, 'reply:5'],
    [{ kind: 'quote', id: '5' } as const, 'quote:5'],
    [{ kind: 'edit', id: '5' } as const, 'edit:5'],
    [{ kind: 'dm', id: 'alice@other.example' } as const, 'dm:alice@other.example'],
  ])('keys %o as %s and reads it back', (target, context) => {
    expect(draftContext(target)).toBe(context);
    expect(parseDraftContext(context)).toStrictEqual(target);
  });

  it('keys a DM whatever the case of the handle, and reads nothing else', () => {
    expect(draftContext({ kind: 'dm', id: 'Alice' })).toBe('dm:alice');
    expect(parseDraftContext('reply:')).toBeNull();
    expect(parseDraftContext('else')).toBeNull();
  });

  it.each([
    [{}, 'new', ''],
    [{ inReplyTo: BOUND }, 'reply:5', BOUND.status.account.acct],
    [{ quoteOf: BOUND }, 'quote:5', BOUND.status.account.acct],
    [{ editing: BOUND }, 'edit:5', ''],
  ])('reads a composer bound by %o', (binding, context, who) => {
    const fields: ComposerFields = { ...BLANK, ...binding };

    expect(draftContext(composerTarget(fields))).toBe(context);
    expect(composerAddressee(fields)).toBe(who);
  });

  it('keeps the text, warning, audience, poll and language, never media', () => {
    expect(draftFields({ ...BLANK, mediaIds: ['1'] })).toStrictEqual(BLANK);
    expect(draftFields({ ...BLANK, poll: POLL })).toStrictEqual({ ...BLANK, poll: POLL });
    expect(draftFields({ ...BLANK, language: '' })).toStrictEqual({ ...BLANK, language: '' });
  });
});

describe(worthSaving, () => {
  it.each([BLANK, { ...BLANK, text: '  \n ' }, { ...PREFILL, text: '@alice' }])(
    'does not save blank or prefill-only %o',
    (fields) => {
      expect(worthSaving(fields, PREFILL)).toBe(false);
    },
  );

  it.each([
    { ...PREFILL, text: '@alice hi' },
    { ...PREFILL, spoiler: 'cw' },
    { ...PREFILL, visibility: 'private' as const },
    { ...PREFILL, poll: POLL },
  ])('saves %o', (fields) => {
    expect(worthSaving(fields, PREFILL)).toBe(true);
  });

  it('does not save the warning the box was opened with', () => {
    const opened = { ...PREFILL, spoiler: 're: cw' };

    expect(worthSaving(opened, opened)).toBe(false);
  });
});

describe(keepBox, () => {
  it('overwrites the draft with a box worth saving', () => {
    const shelf = memoryShelf(() => 0);
    keepBox(shelf, box({ fields: { ...BLANK, text: 'hi' }, hadMedia: true }));

    expect(shelf.list('k')).toStrictEqual([savedDraft({ text: 'hi', hadMedia: true })]);
  });

  it.each([BLANK, PREFILL])('deletes the draft when an engaged box holds only %o', (fields) => {
    const shelf = memoryShelf();
    shelf.put('k', savedDraft());
    keepBox(shelf, box({ fields, opened: PREFILL, engaged: true }));

    expect(shelf.list('k')).toStrictEqual([]);
  });

  it('leaves the draft alone for an untouched box', () => {
    const shelf = memoryShelf();
    shelf.put('k', savedDraft());
    keepBox(shelf, box());

    expect(shelf.list('k')).toHaveLength(1);
  });
});
