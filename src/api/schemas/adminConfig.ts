/**
 * Pleroma's admin config answer (decision 29), as `GET` and `POST`
 * `/api/v1/pleroma/admin/config` send it. Each entry's `value` stays unknown
 * here; ../adminConfigWire reads it. An entry that is not one is dropped
 * instead of failing the whole answer.
 */
import * as v from 'valibot';

/** One `{group, key, value}` entry; keys beyond these (`db`) are kept and unused. */
const EntrySchema = v.looseObject({ group: v.string(), key: v.string(), value: v.unknown() });

/** The answer: the usable entries, and whether a restart is pending. */
export const AdminConfigSchema = v.object({
  configs: v.pipe(
    v.array(v.unknown()),
    v.transform((items) =>
      items.flatMap((item) => {
        const result = v.safeParse(EntrySchema, item);
        return result.success ? [result.output] : [];
      }),
    ),
  ),
  need_reboot: v.optional(v.boolean(), false),
});
