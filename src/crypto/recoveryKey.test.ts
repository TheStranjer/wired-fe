/**
 * Tests for the recovery key text (WFE-392; spec appendix "Cryptographic key
 * representation"): the header and parity bytes, base58 in groups of four,
 * whitespace ignored on reading, and every way a typed key can be wrong.
 */
import { describe, expect, it } from 'vitest';

import { encodeBase58 } from './base58';
import { KEY_LENGTH, decodeRecoveryKey, encodeRecoveryKey } from './recoveryKey';

/** A key whose bytes are all different. */
const KEY = Uint8Array.from({ length: KEY_LENGTH }, (_, index) => index * 7 + 3);

/** The payload the spec describes for {@link key}: header, key, XOR of both. */
function payloadOf(key: Uint8Array, header: readonly [number, number] = [0x8b, 0x01]): Uint8Array {
  const body = Uint8Array.from([...header, ...key]);
  return Uint8Array.from([...body, body.reduce((total, byte) => total ^ byte, 0)]);
}

describe(encodeRecoveryKey, () => {
  it('is the base58 of header, key and parity byte, in groups of four', () => {
    const text = encodeRecoveryKey(KEY);

    expect(text.replaceAll(' ', '')).toBe(encodeBase58(payloadOf(KEY)));
    expect(text.split(' ').map((group) => group.length)).toStrictEqual(
      new Array<number>(12).fill(4),
    );
  });

  it('writes the same key the same way', () => {
    expect(encodeRecoveryKey(KEY)).toBe(encodeRecoveryKey(Uint8Array.from(KEY)));
  });

  it('writes different keys differently', () => {
    expect(encodeRecoveryKey(new Uint8Array(KEY_LENGTH))).not.toBe(encodeRecoveryKey(KEY));
  });
});

describe(decodeRecoveryKey, () => {
  it('reads back the key', () => {
    expect(decodeRecoveryKey(encodeRecoveryKey(KEY))).toStrictEqual(KEY);
  });

  it('ignores whitespace, wherever it is', () => {
    const text = encodeRecoveryKey(KEY).replaceAll(' ', '\n ');

    expect(decodeRecoveryKey(`  ${text}\t`)).toStrictEqual(KEY);
  });

  it('refuses a character that is not base58', () => {
    expect(decodeRecoveryKey(`0${encodeRecoveryKey(KEY).slice(1)}`)).toBeNull();
  });

  it('refuses text that is too long, or empty', () => {
    expect(decodeRecoveryKey(`${encodeRecoveryKey(KEY)} zzzz`)).toBeNull();
    expect(decodeRecoveryKey('')).toBeNull();
  });

  it('refuses a wrong header, even with a matching parity byte', () => {
    expect(decodeRecoveryKey(encodeBase58(payloadOf(KEY, [0x8b, 0x02])))).toBeNull();
    expect(decodeRecoveryKey(encodeBase58(payloadOf(KEY, [0x8c, 0x01])))).toBeNull();
  });

  it('refuses a parity byte that does not match', () => {
    const payload = payloadOf(KEY);
    payload[payload.length - 1] = (payload.at(-1) ?? 0) ^ 1;

    expect(decodeRecoveryKey(encodeBase58(payload))).toBeNull();
  });

  it('refuses a key with one byte changed', () => {
    const payload = payloadOf(KEY);
    payload[10] = (payload[10] ?? 0) ^ 0x40;

    expect(decodeRecoveryKey(encodeBase58(payload))).toBeNull();
  });
});
