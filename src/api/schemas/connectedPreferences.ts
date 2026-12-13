/**
 * A user's Connected preferences (decision 28), as Wired answers
 * `/api/v1/wired/timelines/connected/preferences`: how far they opted in and
 * which languages Connected may show them. A field the answer leaves out
 * reads as the server's default.
 */
import * as v from 'valibot';

/** Every opt-in level the server stores. */
const CONSENTS = ['off', 'connected', 'learning', 'device'] as const;

/** How far a user opts in to Connected. */
export type ConnectedConsent = (typeof CONSENTS)[number];

/** What WiredFE can choose: never `device`. */
export type ChosenConsent = Exclude<ConnectedConsent, 'device'>;

/** A user's Connected preferences. */
export type ConnectedPreferences = {
  /** The user's choice; null until they make one. */
  readonly consent: ConnectedConsent | null;
  /** Whether posts in other languages are dropped, and which languages are kept. */
  readonly languageFilter: { readonly enabled: boolean; readonly languages: readonly string[] };
};

/** The wire shape of the language filter. */
const LanguageFilterSchema = v.object({
  enabled: v.optional(v.boolean(), true),
  languages: v.optional(v.array(v.string()), []),
});

/** The preferences object, renamed to camelCase. */
export const ConnectedPreferencesSchema = v.pipe(
  v.object({
    consent: v.optional(v.nullable(v.picklist(CONSENTS)), null),
    language_filter: v.optional(LanguageFilterSchema, {}),
  }),
  v.transform(({ consent, language_filter: languageFilter }): ConnectedPreferences => {
    return { consent, languageFilter };
  }),
);
