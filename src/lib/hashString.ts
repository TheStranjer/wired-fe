/**
 * A short, stable, non-cryptographic hash of a string (cyrb53), for names
 * derived from a longer key: the same text always gives the same lowercase hex
 * digits, and two different texts all but never do. It hides nothing and
 * protects nothing; it only keeps a name short and free of the characters of
 * the text it came from.
 */

/** The first seeds of the two 32-bit halves. */
const SEED_HIGH = 0xdeadbeef;
const SEED_LOW = 0x41c6ce57;

/** The multipliers that mix each character into the halves. */
const MIX_HIGH = 2654435761;
const MIX_LOW = 1597334677;

/** The multipliers of the final avalanche. */
const AVALANCHE_A = 2246822507;
const AVALANCHE_B = 3266489909;

/** 2^32, to place the high half above the low one. */
const HALF = 4294967296;

/** The 21 bits of the high half that fit a safe integer. */
const HIGH_MASK = 2097151;

/** The lowercase hex hash of {@link text}. */
export function hashString(text: string): string {
  let high = SEED_HIGH;
  let low = SEED_LOW;
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    high = Math.imul(high ^ code, MIX_HIGH);
    low = Math.imul(low ^ code, MIX_LOW);
  }
  high = Math.imul(high ^ (high >>> 16), AVALANCHE_A) ^ Math.imul(low ^ (low >>> 13), AVALANCHE_B);
  low = Math.imul(low ^ (low >>> 16), AVALANCHE_A) ^ Math.imul(high ^ (high >>> 13), AVALANCHE_B);
  return (HALF * (HIGH_MASK & low) + (high >>> 0)).toString(16);
}
