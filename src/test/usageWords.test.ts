/**
 * Tests for the words {@link usageWords} reads out of a usage line (WFE-487):
 * alternatives, subcommands after a command and forms after a bar, and none of
 * the placeholders around them.
 */
import { describe, expect, it } from 'vitest';

import { usageWords } from './usageWords';

describe(usageWords, () => {
  it('reads the alternatives of a list, in brackets, angle brackets or bare', () => {
    expect(usageWords('/vis [public|unlisted|direct] [text]')).toStrictEqual([
      'public',
      'unlisted',
      'direct',
    ]);
    expect(usageWords('/swap <left|right>')).toStrictEqual(['left', 'right']);
    expect(usageWords('/resize width|height +N|-N|N')).toStrictEqual(['width', 'height']);
  });

  it('reads the word after a command, also before a list', () => {
    expect(usageWords('/win <number> | /win next | /win move <number>')).toStrictEqual([
      'next',
      'move',
    ]);
    expect(usageWords('/sync fallback add|rm|up <handle>')).toStrictEqual([
      'add',
      'rm',
      'up',
      'fallback',
    ]);
  });

  it('reads the forms after a bar', () => {
    expect(usageWords('/select next | prev | none | <label>')).toStrictEqual([
      'next',
      'prev',
      'none',
    ]);
    expect(usageWords('/whois [label | @user@host] | edit')).toStrictEqual(['edit']);
  });

  it('leaves placeholders, handles and flags alone', () => {
    expect(usageWords('/mute [target] [duration] --in <placement> @lain|@wired')).toStrictEqual([]);
    expect(usageWords('/place [go [@account]]')).toStrictEqual([]);
  });

  it('reads each word once', () => {
    expect(usageWords('/feed add|rm <name> | /feed add')).toStrictEqual(['add', 'rm']);
  });
});
