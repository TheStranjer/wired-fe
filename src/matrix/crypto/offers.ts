/**
 * The automatic Matrix offers made in this page session (WFE-409): an account
 * is offered recovery, or verifying this device, once per page load. Closing
 * the offer or pressing "Not now" must not bring it back when the crypto state
 * flips again, so the offer is remembered, in memory only, until the page
 * reloads. `/recovery` and `/verifysession` do not ask this.
 */

/** The automatic offers there are. */
export type OfferKind = 'recovery' | 'verifyDevice';

/** The offers made so far, as `kind:accountKey`. */
const MADE = new Set<string>();

/** Whether {@link kind} may be offered to {@link accountKey}: true the first time, and the offer is then recorded; false after. */
export function claimOffer(kind: OfferKind, accountKey: string): boolean {
  const id = `${kind}:${accountKey}`;
  if (MADE.has(id)) {
    return false;
  }
  MADE.add(id);
  return true;
}

/** Forgets every offer made, as a page reload does. */
export function resetOffers(): void {
  MADE.clear();
}
