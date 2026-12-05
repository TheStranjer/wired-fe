/**
 * The filter form's fields (WFE-457): where they start, what they may hold and
 * the request body they make. Pure.
 */

import type { FilterInput } from '../../api/endpoints/filters';
import type { FilterContext, FilterV1 } from '../../api/schemas/filter';
import { DEFAULT_CONTEXTS, EXPIRY_PRESETS, FILTER_CONTEXTS } from '../../state/filterChoices';

/** The expiry choice that never expires. */
export const NEVER = 'never';

/** The expiry choice that leaves an existing filter's expiry as it is. */
export const KEEP = 'keep';

/** The form's fields. */
export type FilterDraft = {
  readonly phrase: string;
  readonly context: readonly FilterContext[];
  readonly wholeWord: boolean;
  readonly drop: boolean;
  /** {@link NEVER}, {@link KEEP} or a key of the expiry presets. */
  readonly expiry: string;
};

/** The fields of a new filter, or of {@link filter} to change it. */
export function draftOf(filter: FilterV1 | null): FilterDraft {
  if (filter === null) {
    const context = DEFAULT_CONTEXTS;
    return { phrase: '', context, wholeWord: false, drop: false, expiry: NEVER };
  }
  return {
    phrase: filter.phrase,
    context: filter.context,
    wholeWord: filter.whole_word,
    drop: filter.irreversible,
    expiry: filter.expires_at === null ? NEVER : KEEP,
  };
}

/** {@link context} with {@link one} checked or not, in the listed order. */
export function withContext(
  context: readonly FilterContext[],
  one: FilterContext,
  checked: boolean,
): readonly FilterContext[] {
  return FILTER_CONTEXTS.filter((each) => (each === one ? checked : context.includes(each)));
}

/** Whether "drop" may be chosen: only home and notifications are checked. */
export function canDrop(context: readonly FilterContext[]): boolean {
  return context.length > 0 && context.every((one) => one === 'home' || one === 'notifications');
}

/** Whether the fields can be sent: a phrase that is not blank and a context. */
export function isComplete(draft: FilterDraft): boolean {
  return draft.phrase.trim() !== '' && draft.context.length > 0;
}

/** The `expires_in` of an expiry choice; none for {@link KEEP}. */
function expiryOf(expiry: string): Pick<FilterInput, 'expires_in'> {
  return expiry === KEEP ? {} : { expires_in: EXPIRY_PRESETS.get(expiry) ?? null };
}

/** The request body the fields make. */
export function inputOf(draft: FilterDraft): FilterInput {
  return {
    phrase: draft.phrase.trim(),
    context: draft.context,
    irreversible: draft.drop && canDrop(draft.context),
    whole_word: draft.wholeWord,
    ...expiryOf(draft.expiry),
  };
}
