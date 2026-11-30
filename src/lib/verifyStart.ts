/**
 * The shapes `/verify` (WFE-400) and the app share: what to ask to verify and
 * what came of it. Kept here so the command layer, which cannot reach the
 * Matrix layer, and the Matrix layer that does the asking agree on them.
 */

/** What to ask: the account's own devices (one, or all when {@link deviceId} is null), or another user in a direct room. */
export type VerifyRequest =
  | { readonly kind: 'own'; readonly deviceId: string | null }
  | { readonly kind: 'user'; readonly userId: string; readonly roomId: string };

/** The session that was started, or the line that says why none was. */
export type VerifyAnswer =
  | { readonly ok: true; readonly sessionId: string; readonly user: string }
  | { readonly ok: false; readonly message: string };

/** The verification and key-restore calls a command context carries (the app builds them). */
export type VerifyCalls = {
  /** Why the account's machine cannot verify right now (another tab holds it, still starting, not running); null when it can. */
  readonly refusal: (accountKey: string) => string | null;
  /** Makes the request and has the session followed. */
  readonly start: (accountKey: string, request: VerifyRequest) => Promise<VerifyAnswer>;
  /** Restores the account's room keys from its key backup (`/restorekeys`, WFE-398): why it could not start, or null once it ran. */
  readonly restoreKeys: (accountKey: string) => Promise<string | null>;
};
