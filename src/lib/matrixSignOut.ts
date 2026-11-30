/**
 * The shapes the sign-out command (WFE-394) and the Matrix layer share. Kept
 * here so the command layer, which cannot reach the Matrix layer, and the
 * Matrix layer that does the work agree on them.
 */

/** The Matrix calls of `/account logout` (the app builds them). */
export type MatrixSignOutCalls = {
  /**
   * Whether signing out of {@link accountKey} would lose encrypted history:
   * there is no secret storage, or no active key backup, or either could not
   * be found out. False for an account with no Matrix.
   */
  readonly risk: (accountKey: string) => Promise<boolean>;
  /**
   * Logs the Matrix device out on the server (best effort), closes the
   * account's machine, releases its lock and deletes its crypto store. False
   * when the store could not be deleted because another tab holds it.
   */
  readonly leave: (accountKey: string) => Promise<boolean>;
};
