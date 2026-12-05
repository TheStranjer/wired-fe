/** Tests for the `--lang <code>` flag of the commands that post. */
import { describe, expect, it } from 'vitest';

import { splitLanguage } from './postLanguageFlag';
import { err, ok } from '../lib/result';

const REFUSED = err('--lang takes a two-letter language code, or none');

describe(splitLanguage, () => {
  it('leaves arguments without the flag alone', () => {
    expect(splitLanguage(' say --language ')).toStrictEqual(
      ok({ rest: ' say --language ', language: undefined }),
    );
  });

  it('reads the flag in front or behind', () => {
    expect(splitLanguage('--lang de hallo  du')).toStrictEqual(
      ok({ rest: 'hallo  du', language: 'de' }),
    );
    expect(splitLanguage('hallo --lang de')).toStrictEqual(ok({ rest: 'hallo', language: 'de' }));
    expect(splitLanguage('--lang ja')).toStrictEqual(ok({ rest: '', language: 'ja' }));
  });

  it('reads none as no language', () => {
    expect(splitLanguage('hi --lang none')).toStrictEqual(ok({ rest: 'hi', language: '' }));
  });

  it.each(['--lang', 'hi --lang', '--lang eng hi', 'hi --lang DE'])('refuses "%s"', (args) => {
    expect(splitLanguage(args)).toStrictEqual(REFUSED);
  });
});
