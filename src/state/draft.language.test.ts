/**
 * Tests for the post's language in the drafts (WFE-467): the create payload
 * carries it, an empty one sends nothing, and a box or the post it answers
 * settles it.
 */
import { describe, expect, it } from 'vitest';

import { type ComposerFields, draftToNewStatus, fieldsToDraft } from './draft';
import { replyDraft } from './replyDraft';
import { status } from '../test/fixtures';

const FIELDS: ComposerFields = { text: 'a', spoiler: '', visibility: 'public' };

/** Fields answering a post written in {@link language}. */
function replying(language: string | null): ComposerFields {
  return { ...FIELDS, inReplyTo: { status: status('7', { language }), accountKey: 'a#1' } };
}

describe(draftToNewStatus, () => {
  it('carries the language', () => {
    expect(draftToNewStatus({ text: 'hi', language: 'de' }, 'public')).toStrictEqual({
      status: 'hi',
      visibility: 'public',
      language: 'de',
    });
  });

  it('sends none for an empty one', () => {
    expect(draftToNewStatus({ text: 'hi', language: '' }, 'public')).not.toHaveProperty('language');
  });
});

describe(fieldsToDraft, () => {
  it('leaves the language open while neither the box nor a replied-to post names one', () => {
    expect(fieldsToDraft(FIELDS)).not.toHaveProperty('language');
    expect(fieldsToDraft(replying(null))).not.toHaveProperty('language');
  });

  it("takes the replied-to post's language until the box picks one", () => {
    expect(fieldsToDraft(replying('ja')).language).toBe('ja');
    expect(fieldsToDraft({ ...replying('ja'), language: '' }).language).toBe('');
  });
});

describe(replyDraft, () => {
  it('answers in the language of the post, as two letters', () => {
    const post = status('7', { language: 'zh-CN' });

    expect(replyDraft(post, { ownAcct: 'lain@wired.example', inBody: true }, 'hi').language).toBe(
      'zh',
    );
  });
});
