/** Tests for reading the codes of `/discover languages`. */
import { describe, expect, it } from 'vitest';

import { badLanguageCode, parseLanguages } from './discoverLanguages';
import { err, ok } from '../lib/result';

/** `count` different codes: `aa`, `ab`, … */
function codes(count: number): string {
  const letters = 'abcdefghijklmnopqrstuvwxyz';
  return Array.from({ length: count }, (_, index) => `a${letters.charAt(index)}`).join(',');
}

describe(parseLanguages, () => {
  it.each([
    ['en,de', ['en', 'de']],
    ['en de', ['en', 'de']],
    [' EN , de ,en', ['en', 'de']],
    ['deu', ['deu']],
  ])('reads %j', (text, expected) => {
    expect(parseLanguages(text)).toStrictEqual(ok(expected));
  });

  it.each(['e', 'engl', 'e1', 'en,engl'])('refuses %j as a code', (text) => {
    expect(parseLanguages(text)).toStrictEqual(err('badCode'));
  });

  it.each(['', ' , '])('refuses %j as empty', (text) => {
    expect(parseLanguages(text)).toStrictEqual(err('empty'));
  });

  it('takes 20 codes and refuses 21', () => {
    expect(parseLanguages(codes(20)).ok).toBe(true);
    expect(parseLanguages(codes(21))).toStrictEqual(err('tooMany'));
  });
});

describe(badLanguageCode, () => {
  it('names the first word that is no code', () => {
    expect(badLanguageCode('en, e1 engl')).toBe('e1');
    expect(badLanguageCode('en')).toBeUndefined();
  });
});
