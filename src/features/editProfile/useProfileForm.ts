/**
 * The state of one edit-profile form: what was loaded, what the inputs hold
 * now, and the moves between them — edit, revert, save.
 */

import { useState } from 'react';

import {
  changesOf,
  type LoadedProfile,
  loadedProfile,
  type ProfileDraft,
  savedProfile,
} from './profileDraft';
import { type ProfileSave, useProfileSave } from './useProfileSave';
import type { CredentialAccount } from '../../api/schemas/credentialAccount';

/** The form as its components see it. */
export type ProfileForm = Pick<ProfileSave, 'saving' | 'outcome'> & {
  readonly draft: ProfileDraft;
  readonly images: LoadedProfile['images'];
  /** Counts the resets, so file inputs can be made anew. */
  readonly version: number;
  /** Whether a save would send anything. */
  readonly changed: boolean;
  readonly edit: (patch: Partial<ProfileDraft>) => void;
  readonly revert: () => void;
  readonly submit: () => Promise<void>;
};

/** The form of {@link profile}, saved as the account {@link accountKey} names. */
export function useProfileForm(profile: CredentialAccount, accountKey: string): ProfileForm {
  const [loaded, setLoaded] = useState(() => loadedProfile(profile));
  const [draft, setDraft] = useState(loaded.draft);
  const [version, setVersion] = useState(0);
  const { saving, outcome, save, clear } = useProfileSave(accountKey);
  const changes = changesOf(loaded.draft, draft);

  const reset = (next: LoadedProfile): void => {
    setLoaded(next);
    setDraft(next.draft);
    setVersion((count) => count + 1);
  };

  return {
    saving,
    outcome,
    draft,
    images: loaded.images,
    version,
    changed: Object.keys(changes).length > 0,
    edit: (patch) => {
      clear();
      setDraft((current) => ({ ...current, ...patch }));
    },
    revert: () => {
      clear();
      reset(loaded);
    },
    submit: async () => {
      const account = await save(changes);
      if (account !== null) {
        reset(savedProfile(draft, account));
      }
    },
  };
}
