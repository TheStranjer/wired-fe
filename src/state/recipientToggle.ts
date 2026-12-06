/**
 * Choosing who a reply is addressed to (WFE-478): every recipient of a reply
 * composer can be addressed or left out, the author included (wired-droid's
 * model). Accts are looked up without a leading `@` and without regard to case;
 * the addressed list keeps the order of the recipients. Pure.
 */

import type { Recipients } from './recipients';

/** How many addressed accts the "To:" line names before it counts the rest. */
const NAMED_ON_LINE = 2;

/** {@link word} without the `@` a reader types in front of an acct. */
function bare(word: string): string {
  return word.startsWith('@') ? word.slice(1) : word;
}

/**
 * The acct of {@link recipients} that {@link word} names: the whole acct, or
 * its local part when only one recipient has it. Null when none matches.
 */
export function findRecipient(recipients: Recipients, word: string): string | null {
  const wanted = bare(word).toLowerCase();
  const whole = recipients.all.find((acct) => acct.toLowerCase() === wanted);
  if (whole !== undefined) {
    return whole;
  }
  const [first, second] = recipients.all.filter(
    (acct) => acct.toLowerCase().split('@')[0] === wanted,
  );
  return first !== undefined && second === undefined ? first : null;
}

/** Whether {@link acct} is one of the addressed recipients. */
export function isAddressed(recipients: Recipients, acct: string): boolean {
  return recipients.addressed.includes(acct);
}

/** {@link recipients} with {@link acct} addressed ({@link on}) or left out. */
export function setAddressed(recipients: Recipients, acct: string, on: boolean): Recipients {
  const chosen = new Set(recipients.addressed);
  if (on) {
    chosen.add(acct);
  } else {
    chosen.delete(acct);
  }
  return { all: recipients.all, addressed: recipients.all.filter((each) => chosen.has(each)) };
}

/** {@link recipients} with the state of {@link acct} turned over. */
export function toggledRecipient(recipients: Recipients, acct: string): Recipients {
  return setAddressed(recipients, acct, !isAddressed(recipients, acct));
}

/** What the "To:" line names: the first addressed accts, and how many more there are. */
export type LineNames = { readonly named: readonly string[]; readonly more: number };

/** The accts of {@link recipients} the "To:" line names, and the count it leaves to "and N more". */
export function lineNames(recipients: Recipients): LineNames {
  const named = recipients.addressed.slice(0, NAMED_ON_LINE);
  return { named, more: recipients.addressed.length - named.length };
}
