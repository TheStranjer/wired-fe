/**
 * The recipients of a reply (WFE-477): the accts it answers, kept apart from
 * its text where the account's server takes an explicit recipient list. Each
 * recipient is addressed or not; the accts the post goes to are the addressed
 * ones. Pure.
 */

/** Everyone a reply answers, and the ones of them it is addressed to; accts without a leading `@`. */
export type Recipients = {
  readonly all: readonly string[];
  readonly addressed: readonly string[];
};

/** Recipients that start out all addressed. */
export function allAddressed(accts: readonly string[]): Recipients {
  return { all: accts, addressed: accts };
}

/** The accts {@link recipients} address; none when there are no recipients. */
export function addressedAccts(recipients: Recipients | undefined): readonly string[] {
  return recipients?.addressed ?? [];
}
