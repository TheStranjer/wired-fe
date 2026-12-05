/**
 * The words a report to moderators is made of that both the API layer and the
 * dialog need (decision 27): the categories Mastodon knows and the longest
 * comment it takes.
 */

/** Why something is reported; only sent to an instance that publishes rules. */
export type ReportCategory = 'spam' | 'legal' | 'violation' | 'other';

/** The most characters a report's comment may hold (Mastodon's limit). */
export const REPORT_COMMENT_LIMIT = 1000;
