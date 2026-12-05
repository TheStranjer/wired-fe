/**
 * What the report dialog shows and holds (decision 26). The shapes match what
 * the API answers; this layer may not import it (AGENTS.md "Layout").
 */
import type { ReportCategory } from '../lib/report';

/** One rule of the instance, as plain text; `hint` is empty when there is none. */
export type ReportRule = { readonly id: string; readonly text: string; readonly hint: string };

/** One row of a checkbox list. */
export type CheckOption = {
  readonly value: string;
  readonly label: string;
  readonly hint?: string;
};

/** What the reader has chosen so far. */
export type ReportDraft = {
  /** The values of the ticked posts. */
  readonly posts: ReadonlySet<string>;
  readonly comment: string;
  readonly forward: boolean;
  readonly category: ReportCategory;
  /** The ids of the ticked rules. */
  readonly ruleIds: ReadonlySet<string>;
};
