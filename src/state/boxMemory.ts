/**
 * What an unsent draft keeps of a box, and what a composer remembers for it
 * (WFE-465): the shapes ./draft, ./drafts and ./composerDrafts share.
 */

import type { Recipients } from './recipients';
import type { NewStatus } from '../api/endpoints/statusWrite';
import type { Visibility } from '../api/schemas/status';

/** The fields of a box an unsent draft keeps (WFE-465); media are never among them. */
export type DraftFields = {
  readonly text: string;
  readonly spoiler: string;
  readonly visibility: Visibility;
  readonly poll?: NonNullable<NewStatus['poll']>;
  /** The language picked in the box (WFE-467). */
  readonly language?: string;
  /** Who the reply answers and who of them it is addressed to (WFE-476, WFE-477). */
  readonly recipients?: Recipients;
};

/** What a composer remembers for its unsent draft (WFE-465, ./composerDrafts). */
export type BoxMemory = {
  /** What the box was opened with: the prefill. */
  readonly opened: DraftFields;
  /** The draft restored into it, if one was; null otherwise. */
  readonly restored: { readonly hadMedia: boolean } | null;
  /** The box was changed since it was opened. */
  readonly touched: boolean;
};
