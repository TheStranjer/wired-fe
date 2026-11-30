/**
 * Tests for base58 (WFE-392): the Bitcoin alphabet, fixed-width decoding, and
 * the refusals (a character outside the alphabet, a number too big).
 */
import { describe, expect, it } from 'vitest';

import { decodeBase58, encodeBase58 } from './base58';

describe(encodeBase58, () => {
  it('writes the Bitcoin digits', () => {
    expect(encodeBase58(new Uint8Array([0, 57]))).toBe('z');
    expect(encodeBase58(new Uint8Array([1, 0]))).toBe('5R');
  });

  it('writes nothing for no value', () => {
    expect(encodeBase58(new Uint8Array(3))).toBe('');
  });
});

describe(decodeBase58, () => {
  it('reads the digits back to the width asked for', () => {
    expect(decodeBase58('5R', 2)).toStrictEqual(new Uint8Array([1, 0]));
    expect(decodeBase58('z', 3)).toStrictEqual(new Uint8Array([0, 0, 57]));
  });

  it('round-trips bytes', () => {
    const bytes = Uint8Array.from({ length: 35 }, (_, index) => (index * 37 + 139) % 256);

    expect(decodeBase58(encodeBase58(bytes), 35)).toStrictEqual(bytes);
  });

  it('is null for a character outside the alphabet', () => {
    expect(decodeBase58('0', 2)).toBeNull();
    expect(decodeBase58('l', 2)).toBeNull();
  });

  it('is null for a number too big for the width', () => {
    expect(decodeBase58('zz', 1)).toBeNull();
  });
});
