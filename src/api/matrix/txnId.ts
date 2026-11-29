/**
 * Matrix transaction ids: the client-chosen id that makes a `PUT .../send`
 * idempotent, so a retried request never posts twice.
 */

/** A transaction id no earlier call returned; use it for one logical send, reuse it only to retry that send. */
export function newTxnId(): string {
  return `wired-${crypto.randomUUID()}`;
}
