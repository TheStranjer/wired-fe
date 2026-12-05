/** Tests for the two-letter language codes of posts. */
import { describe, expect, it } from 'vitest';

import { isLanguageCode, twoLetterCode } from './languageCode';

describe(isLanguageCode, () => {
  it.each(['en', 'de', 'ja'])('accepts %s', (code) => {
    expect(isLanguageCode(code)).toBe(true);
  });

  it.each(['', 'e', 'eng', 'EN', 'zh-Hans', '12'])('refuses "%s"', (code) => {
    expect(isLanguageCode(code)).toBe(false);
  });
});

describe(twoLetterCode, () => {
  it('reduces a tag to its primary two letters', () => {
    expect(twoLetterCode('zh-Hans')).toBe('zh');
    expect(twoLetterCode('pt_BR')).toBe('pt');
    expect(twoLetterCode('DE')).toBe('de');
  });

  it('answers null for no tag and for a code that is not two letters', () => {
    expect(twoLetterCode(null)).toBeNull();
    expect(twoLetterCode(undefined)).toBeNull();
    expect(twoLetterCode('')).toBeNull();
    expect(twoLetterCode('ast')).toBeNull();
  });
});
