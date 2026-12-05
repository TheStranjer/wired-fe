/**
 * The stored shape of one key override (WFE-130), as ./settings reads the
 * reader's own bindings back from storage.
 */
import * as v from 'valibot';

/** One stored key override. */
export const KeyOverrideSchema = v.object({
  mode: v.picklist(['insert', 'navigation']),
  chord: v.string(),
  line: v.nullable(v.string()),
});
