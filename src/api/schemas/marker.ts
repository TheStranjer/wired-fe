/**
 * The Marker entity (decisions 7 and 22): how far the account has read one
 * timeline, as `/api/v1/markers` answers it on Wired, Mastodon and
 * Pleroma/Akkoma. A timeline the server holds no marker for is absent from the
 * answer; Pleroma and Akkoma only ever keep `notifications`.
 */
import * as v from 'valibot';

import { CountSchema } from './common';

/** One timeline's marker. */
const MarkerSchema = v.object({
  /** The id of the newest read timeline entry; for a boost, the boost's own id. */
  last_read_id: v.string(),
  version: CountSchema,
  /** ISO 8601; Pleroma sends no zone offset. */
  updated_at: v.string(),
  /** Wired's and Pleroma's addition; Mastodon sends none. */
  pleroma: v.optional(v.object({ unread_count: CountSchema })),
});

/** The `{ timeline: marker }` object both marker calls answer with. */
export const MarkersSchema = v.object({
  home: v.optional(MarkerSchema),
  notifications: v.optional(MarkerSchema),
});

/** One timeline's read marker. */
export type Marker = v.InferOutput<typeof MarkerSchema>;

/** The markers of an answer, by timeline; an absent key means no marker. */
export type Markers = v.InferOutput<typeof MarkersSchema>;
