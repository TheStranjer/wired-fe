/**
 * The shared `wired` settings (decision 17), which Wired Droid and WiredFE
 * both read: WiredFE takes the default timeline from them and nothing else.
 * The same words check the copy kept in local storage on servers without a
 * settings store.
 */
import * as v from 'valibot';

/** The timelines an account may start on, in the order they are offered. */
export const DEFAULT_TIMELINES = ['home', 'local', 'federated', 'connected', 'trending'] as const;

/** One timeline an account may start on. */
export type DefaultTimeline = (typeof DEFAULT_TIMELINES)[number];

/** The part of the shared `wired` settings WiredFE reads: null when absent or a value it does not know. */
export type SharedSettings = { readonly defaultTimeline: DefaultTimeline | null };

/** Whether {@link value} is a timeline WiredFE knows. */
function isDefaultTimeline(value: unknown): value is DefaultTimeline {
  return DEFAULT_TIMELINES.some((timeline) => timeline === value);
}

/** The shared object as the server sends it: other keys, and values added later, are not failures. */
export const SharedSettingsSchema = v.pipe(
  v.looseObject({ default_timeline: v.optional(v.unknown()) }),
  v.transform(({ default_timeline: value }): SharedSettings => {
    return { defaultTimeline: isDefaultTimeline(value) ? value : null };
  }),
);

/** The local copy: each account key with the timeline it chose. */
export const LocalDefaultsSchema = v.record(v.string(), v.picklist(DEFAULT_TIMELINES));
