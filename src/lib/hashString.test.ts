/** Tests for the string hash: stable, short, hex, and different for different text. */
import { describe, expect, it } from 'vitest';

import { hashString } from './hashString';

describe(hashString, () => {
  it('gives the same hex digits for the same text', () => {
    expect(hashString('https://wired.example#1')).toBe(hashString('https://wired.example#1'));
    expect(hashString('https://wired.example#1')).toMatch(/^[0-9a-f]+$/);
  });

  it('gives different digits for different text', () => {
    expect(hashString('https://wired.example#1')).not.toBe(hashString('https://wired.example#2'));
    expect(hashString('')).not.toBe(hashString('a'));
  });

  it('keeps no character of the text it came from apart from hex digits', () => {
    expect(hashString('https://wired.example#1')).not.toContain('/');
    expect(hashString('https://wired.example#1').length).toBeLessThanOrEqual(14);
  });
});
