/**
 * The edit-profile form as plain data: what the loaded profile fills it with,
 * the transitions of its field rows, which parts of it a save has to send and
 * what it holds once saved. Text comes from the `source` block, never from the
 * account's HTML. Pure.
 */

import type { ProfileChanges } from '../../api/endpoints/profile';
import type { Account } from '../../api/schemas/account';
import type { CredentialAccount, SourceField } from '../../api/schemas/credentialAccount';

/** One field row; the id keeps its inputs apart while rows come and go. */
export type DraftField = SourceField & { readonly id: number };

/** What the form's inputs hold. */
export type ProfileDraft = {
  readonly displayName: string;
  readonly note: string;
  readonly fields: readonly DraftField[];
  readonly locked: boolean;
  readonly bot: boolean;
  /** Null when the server reports none, and the form then offers none. */
  readonly discoverable: boolean | null;
  /** The picked replacement; null keeps the picture the server has. */
  readonly avatar: File | null;
  readonly header: File | null;
};

/** The form's starting point: its values and the pictures the server has. */
export type LoadedProfile = {
  readonly draft: ProfileDraft;
  readonly images: { readonly avatar: string; readonly header: string };
};

/** {@link fields} numbered as rows. */
function rows(fields: readonly SourceField[]): readonly DraftField[] {
  return fields.map(({ name, value }, id) => ({ id, name, value }));
}

/** The rows that say something, as the server takes them. */
function filled(fields: readonly SourceField[]): readonly SourceField[] {
  return fields
    .filter((field) => field.name !== '' || field.value !== '')
    .map(({ name, value }) => ({ name, value }));
}

/** The form of {@link profile} as the server has it. */
export function loadedProfile({ account, source }: CredentialAccount): LoadedProfile {
  return {
    draft: {
      displayName: account.display_name,
      note: source.note,
      fields: rows(source.fields),
      locked: account.locked,
      bot: account.bot,
      discoverable: source.discoverable,
      avatar: null,
      header: null,
    },
    images: { avatar: account.avatar, header: account.header },
  };
}

/** The form after a save of {@link draft} that the server answered with {@link account}. */
export function savedProfile(draft: ProfileDraft, account: Account): LoadedProfile {
  const source = {
    note: draft.note,
    fields: filled(draft.fields),
    discoverable: draft.discoverable,
  };
  return loadedProfile({ account, source });
}

/** {@link fields} with one empty row more. */
export function withNewField(fields: readonly DraftField[]): readonly DraftField[] {
  const id = Math.max(-1, ...fields.map((field) => field.id)) + 1;
  return [...fields, { id, name: '', value: '' }];
}

/** {@link fields} without row {@link id}. */
export function withoutField(fields: readonly DraftField[], id: number): readonly DraftField[] {
  return fields.filter((field) => field.id !== id);
}

/** {@link fields} with {@link patch} laid over row {@link id}. */
export function withField(
  fields: readonly DraftField[],
  id: number,
  patch: Partial<SourceField>,
): readonly DraftField[] {
  return fields.map((field) => (field.id === id ? { ...field, ...patch } : field));
}

/** The changed text: name, bio and, as a whole list, the fields. */
function textChanges(before: ProfileDraft, after: ProfileDraft): ProfileChanges {
  const fields = filled(after.fields);
  const sameFields = JSON.stringify(fields) === JSON.stringify(filled(before.fields));
  return {
    ...(after.displayName === before.displayName ? {} : { displayName: after.displayName }),
    ...(after.note === before.note ? {} : { note: after.note }),
    ...(sameFields ? {} : { fields }),
  };
}

/** The checkboxes that were flipped. */
function flagChanges(before: ProfileDraft, after: ProfileDraft): ProfileChanges {
  const { discoverable } = after;
  return {
    ...(after.locked === before.locked ? {} : { locked: after.locked }),
    ...(after.bot === before.bot ? {} : { bot: after.bot }),
    ...(discoverable === null || discoverable === before.discoverable ? {} : { discoverable }),
  };
}

/** The pictures that were picked. */
function fileChanges({ avatar, header }: ProfileDraft): ProfileChanges {
  return {
    ...(avatar === null ? {} : { avatar }),
    ...(header === null ? {} : { header }),
  };
}

/** What a save sends: only what differs between {@link before} and {@link after}. */
export function changesOf(before: ProfileDraft, after: ProfileDraft): ProfileChanges {
  return { ...textChanges(before, after), ...flagChanges(before, after), ...fileChanges(after) };
}
