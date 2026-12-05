/**
 * A scheduled post (decision 25): what Mastodon, Pleroma, Akkoma and Wired
 * answer instead of a status when a create carries `scheduled_at`, and what
 * `GET /api/v1/scheduled_statuses` lists. Only what is shown is kept; Pleroma
 * sends nulls for the params it was not given and may leave the attachments
 * out. {@link CreatedStatusSchema} reads either answer of a create.
 */
import * as v from 'valibot';

import { type Status, StatusSchema, type Visibility, VisibilitySchema } from './status';
import { isRecord } from '../../lib/guards';

/** A post the instance holds until its time. */
export type ScheduledStatus = {
  readonly id: string;
  /** When it goes out, ISO 8601. */
  readonly scheduled_at: string;
  readonly params: {
    /** The plain text as typed. */
    readonly text: string;
    /** The content warning; empty means none. */
    readonly spoiler_text: string;
    /** The audience; null when the instance did not say. */
    readonly visibility: Visibility | null;
  };
  /** The attachments, of which only the count is shown. */
  readonly media_attachments: readonly unknown[];
};

/** The wire shape of a {@link ScheduledStatus}. */
export const ScheduledStatusSchema: v.GenericSchema<unknown, ScheduledStatus> = v.object({
  id: v.string(),
  scheduled_at: v.string(),
  params: v.object({
    text: v.nullish(v.string(), ''),
    spoiler_text: v.nullish(v.string(), ''),
    visibility: v.nullish(VisibilitySchema, null),
  }),
  media_attachments: v.nullish(v.array(v.unknown()), []),
});

/** What a create answered: the post itself, or the schedule that will make it. */
export type CreatedStatus =
  | { readonly kind: 'posted'; readonly status: Status }
  | { readonly kind: 'scheduled'; readonly scheduled: ScheduledStatus };

const ScheduledAnswerSchema = v.pipe(
  ScheduledStatusSchema,
  v.transform((scheduled): CreatedStatus => ({ kind: 'scheduled', scheduled })),
);

const PostedAnswerSchema = v.pipe(
  StatusSchema,
  v.transform((status): CreatedStatus => ({ kind: 'posted', status })),
);

/** Either answer of a create: only a scheduled one carries `scheduled_at`. */
export const CreatedStatusSchema: v.GenericSchema<unknown, CreatedStatus> = v.lazy((input) =>
  isRecord(input) && 'scheduled_at' in input ? ScheduledAnswerSchema : PostedAnswerSchema,
);
