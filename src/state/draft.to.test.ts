/**
 * Tests for the recipients of a draft (WFE-476): they reach the create payload
 * only where explicit addressing works, an empty list never does, and a
 * composer's recipients become the draft's `to`.
 */
import { describe, expect, it } from 'vitest';

import { type ComposerFields, draftToNewStatus, fieldsToDraft } from './draft';

const FIELDS: ComposerFields = { text: 'a', spoiler: '', visibility: 'public' };

describe(draftToNewStatus, () => {
  it('carries the recipients when the backend has explicit addressing', () => {
    expect(draftToNewStatus({ text: 'hi', to: ['lain'] }, 'public', true).to).toStrictEqual([
      'lain',
    ]);
  });

  it('drops them when the capability is missing, whether asked or by default', () => {
    expect(draftToNewStatus({ text: 'hi', to: ['lain'] }, 'public', false)).not.toHaveProperty(
      'to',
    );
    expect(draftToNewStatus({ text: 'hi', to: ['lain'] }, 'public')).not.toHaveProperty('to');
  });

  it('sends none for an empty or unset list', () => {
    expect(draftToNewStatus({ text: 'hi', to: [] }, 'public', true)).not.toHaveProperty('to');
    expect(draftToNewStatus({ text: 'hi' }, 'public', true)).not.toHaveProperty('to');
  });
});

describe(fieldsToDraft, () => {
  it('turns the addressed recipients into `to`, leaving it out when there are none', () => {
    const recipients = { all: ['lain', 'bob'], addressed: ['lain'] };

    expect(fieldsToDraft({ ...FIELDS, recipients }).to).toStrictEqual(['lain']);
    expect(
      fieldsToDraft({ ...FIELDS, recipients: { all: ['lain'], addressed: [] } }),
    ).not.toHaveProperty('to');
    expect(fieldsToDraft(FIELDS)).not.toHaveProperty('to');
  });
});
