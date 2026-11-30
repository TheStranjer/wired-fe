/**
 * The recovery key as the user sees it (WFE-392; spec appendix "Cryptographic
 * key representation"): the 32-byte secret-storage key behind the header
 * `0x8B 0x01`, followed by a parity byte (the XOR of all the bytes before it),
 * written in base58 and cut into groups of four characters.
 */
import { decodeBase58, encodeBase58 } from './base58';

/** The two bytes every recovery key starts with, as one number. */
const HEADER = 0x8b01;

/** Bytes in a secret-storage key. */
export const KEY_LENGTH = 32;

/** Header, key and parity byte. */
const PAYLOAD_LENGTH = KEY_LENGTH + 3;

/** Characters in one group of the written key. */
const GROUP = 4;

/** The XOR of every byte of {@link bytes}. */
function parity(bytes: Uint8Array): number {
  return bytes.reduce((total, byte) => total ^ byte, 0);
}

/** The recovery key of {@link key}: base58 in groups of four, separated by spaces. */
export function encodeRecoveryKey(key: Uint8Array): string {
  const payload = new Uint8Array(PAYLOAD_LENGTH);
  new DataView(payload.buffer).setUint16(0, HEADER);
  payload.set(key, 2);
  payload[PAYLOAD_LENGTH - 1] = parity(payload.subarray(0, PAYLOAD_LENGTH - 1));
  const text = encodeBase58(payload);
  return Array.from({ length: Math.ceil(text.length / GROUP) }, (_, group) =>
    text.slice(group * GROUP, (group + 1) * GROUP),
  ).join(' ');
}

/**
 * The secret-storage key {@link text} spells; null when it is not a recovery
 * key: a character outside base58, the wrong size, the wrong header or a
 * parity byte that does not match. Whitespace is ignored.
 */
export function decodeRecoveryKey(text: string): Uint8Array<ArrayBuffer> | null {
  const payload = decodeBase58(text.replace(/\s/gu, ''), PAYLOAD_LENGTH);
  if (
    payload === null ||
    new DataView(payload.buffer).getUint16(0) !== HEADER ||
    parity(payload) !== 0
  ) {
    return null;
  }
  return payload.slice(2, PAYLOAD_LENGTH - 1);
}
