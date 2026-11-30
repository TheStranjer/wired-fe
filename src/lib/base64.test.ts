/**
 * Tests for Matrix base64 (WFE-392): written unpadded, read padded or not, and
 * `null` for text that is not base64.
 */
import { describe, expect, it } from 'vitest';

import { fromBase64, toBase64 } from './base64';

describe(toBase64, () => {
  it('writes without padding', () => {
    expect(toBase64(new Uint8Array([104, 105]))).toBe('aGk');
    expect(toBase64(new Uint8Array([104]))).toBe('aA');
  });

  it('writes nothing for no bytes', () => {
    expect(toBase64(new Uint8Array(0))).toBe('');
  });
});

describe(fromBase64, () => {
  it('reads the unpadded form', () => {
    expect(fromBase64('aGk')).toStrictEqual(new Uint8Array([104, 105]));
  });

  it('reads the padded form', () => {
    expect(fromBase64('aGk=')).toStrictEqual(new Uint8Array([104, 105]));
  });

  it('is null for text that is not base64', () => {
    expect(fromBase64('not base64!')).toBeNull();
  });

  it('round-trips every byte value', () => {
    const bytes = Uint8Array.from({ length: 256 }, (_, index) => index);

    expect(fromBase64(toBase64(bytes))).toStrictEqual(bytes);
  });
});
