/**
 * What Wired answers a report of Connected impressions with (decision 28).
 */
import * as v from 'valibot';

/** How many of the reported posts matched something the timeline had served. */
export const ImpressionsSchema = v.object({ accepted: v.number() });
