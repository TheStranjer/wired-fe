/**
 * Base58 with the Bitcoin alphabet (WFE-392), the encoding of Matrix recovery
 * keys (spec appendix "Cryptographic key representation"). Fixed-width: the
 * decoder is told how many bytes to expect, so leading zero bytes need no
 * special case.
 */

/** The Bitcoin base58 alphabet. */
const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

/** {@link bytes} as base58, most significant digit first. */
export function encodeBase58(bytes: Uint8Array): string {
  let value = bytes.reduce((total, byte) => total * 256n + BigInt(byte), 0n);
  let text = '';
  while (value > 0n) {
    text = ALPHABET.charAt(Number(value % 58n)) + text;
    value /= 58n;
  }
  return text;
}

/**
 * The {@link length} bytes {@link text} encodes; null when it holds a
 * character outside the alphabet or a number too big for {@link length} bytes.
 */
export function decodeBase58(text: string, length: number): Uint8Array<ArrayBuffer> | null {
  let value = 0n;
  for (const char of text) {
    const digit = ALPHABET.indexOf(char);
    if (digit < 0) {
      return null;
    }
    value = value * 58n + BigInt(digit);
  }
  const bytes = new Uint8Array(length);
  for (let index = length - 1; index >= 0; index -= 1) {
    bytes[index] = Number(value % 256n);
    value /= 256n;
  }
  return value === 0n ? bytes : null;
}
