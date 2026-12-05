/**
 * The form as data: prefill from the source block, row transitions, what a
 * save sends and what the form holds afterwards.
 */
import { describe, expect, it } from 'vitest';

import {
  changesOf,
  loadedProfile,
  savedProfile,
  withField,
  withNewField,
  withoutField,
} from './profileDraft';
import { status } from '../../test/fixtures';

const ACCOUNT = status('1').account;

const { draft } = loadedProfile({
  account: ACCOUNT,
  source: { note: 'plain', fields: [{ name: 'site', value: 'x' }], discoverable: null },
});

describe(changesOf, () => {
  it('sends nothing for an untouched form, blank rows included', () => {
    expect(changesOf(draft, { ...draft, fields: withNewField(draft.fields) })).toStrictEqual({});
  });

  it('sends each thing that changed', () => {
    const avatar = new File(['a'], 'a.png');
    const header = new File(['h'], 'h.png');
    const after = {
      ...draft,
      displayName: 'New',
      note: 'bio',
      fields: [],
      locked: true,
      bot: true,
      discoverable: true,
      avatar,
      header,
    };

    expect(changesOf(draft, after)).toStrictEqual({
      displayName: 'New',
      note: 'bio',
      fields: [],
      locked: true,
      bot: true,
      discoverable: true,
      avatar,
      header,
    });
  });
});

describe('field rows', () => {
  it('numbers, edits and removes them', () => {
    const added = withNewField(draft.fields);
    const edited = withField(added, 1, { name: 'two' });

    expect(edited).toStrictEqual([
      { id: 0, name: 'site', value: 'x' },
      { id: 1, name: 'two', value: '' },
    ]);
    expect(withoutField(edited, 0)).toStrictEqual([{ id: 1, name: 'two', value: '' }]);
    expect(withNewField([])).toStrictEqual([{ id: 0, name: '', value: '' }]);
  });
});

describe(savedProfile, () => {
  it('takes the server’s name and pictures and drops blank rows and picks', () => {
    const after = savedProfile(
      { ...draft, fields: withNewField(draft.fields), avatar: new File(['a'], 'a.png') },
      { ...ACCOUNT, display_name: 'Trimmed', avatar: 'https://w/new.png' },
    );

    expect(after.draft.displayName).toBe('Trimmed');
    expect(after.draft.fields).toStrictEqual(draft.fields);
    expect(after.draft.avatar).toBeNull();
    expect(after.images.avatar).toBe('https://w/new.png');
  });
});
