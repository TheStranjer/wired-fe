/** Tests for the `--at` and `--lang` that `/post` and `/compose` share. */
import { describe, expect, it } from 'vitest';

import { splitPostFlags } from './postFlags';
import { err, ok } from '../lib/result';
import { fakeCommandContext } from '../test/commandContext';
import { SCHEDULE_NOW } from '../test/scheduled';

const CONTEXT = fakeCommandContext({ now: () => SCHEDULE_NOW });

const AT = new Date(2026, 11, 5, 11, 0).toISOString();

const REFUSED = err('--lang takes a two-letter language code, or none');

describe('splitPostFlags', () => {
  it.each([
    '--at +2h --lang de hi',
    '--lang de --at +2h hi',
    'hi --at +2h --lang de',
    'hi --lang de --at +2h',
    '--lang de hi --at +2h',
    '--at +2h hi --lang de',
  ])('reads both flags of %j', (args) => {
    expect(splitPostFlags(args, CONTEXT)).toStrictEqual(ok({ rest: 'hi', at: AT, language: 'de' }));
  });

  it('names nothing without flags', () => {
    expect(splitPostFlags(' hi ', CONTEXT)).toStrictEqual(
      ok({ rest: 'hi', at: null, language: undefined }),
    );
  });

  it.each(['--lang deu hi', 'hi --lang deu --at +2h'])('refuses the language of %j', (args) => {
    expect(splitPostFlags(args, CONTEXT)).toStrictEqual(REFUSED);
  });

  it('refuses a time it cannot read', () => {
    expect(splitPostFlags('--at whenever --lang de', CONTEXT).ok).toBe(false);
  });
});
