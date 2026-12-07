/**
 * Tests for the completion of `--flags` (WFE-485): the unused flags for a word
 * that starts with `-`, the values of the flag in front of the word, nothing
 * for any other word, and the arguments left once flags and their values are
 * taken out.
 */
import { describe, expect, it } from 'vitest';

import type { ChoiceContext, FlagSpec } from './choiceTypes';
import { flagChoices, withoutFlags } from './flagChoices';
import { initialAppState } from '../state/appState';

/** What the values may read. */
const CONTEXT: ChoiceContext = { capabilities: null, state: initialAppState() };

/** A switch, a flag with two values, and a flag with free-form values. */
const FLAGS: readonly FlagSpec[] = [
  {
    flag: '--all',
    description: 'commands.flag_choices.multiple.description',
    detail: 'commands.flag_choices.multiple.detail',
  },
  {
    flag: '--to',
    description: 'commands.flag_choices.in.description',
    values: () => [
      { word: 'here', description: 'Here' },
      { word: 'there', description: 'There' },
    ],
  },
  { flag: '--when', description: 'commands.flag_choices.at.description', values: () => [] },
];

/** The words {@link flagChoices} offers for {@link typing} after {@link given}; null when none are its business. */
function words(given: readonly string[], typing: string): readonly string[] | null {
  return flagChoices(FLAGS, { given, typing }, CONTEXT)?.map((one) => one.word) ?? null;
}

describe(flagChoices, () => {
  it('offers every flag for a word that starts with a dash', () => {
    expect(words([], '--')).toStrictEqual(['--all', '--to', '--when']);
  });

  it('describes a flag by its message, with its detail when it has one', () => {
    const [all, to] = flagChoices(FLAGS, { given: [], typing: '-' }, CONTEXT) ?? [];

    expect(all?.description).toBe('Let a ballot pick more than one option');
    expect(all?.detail).toBe('Without it a ballot picks exactly one option.');
    expect(to?.description).toBe('Where the window opens');
    expect(to?.detail).toBeUndefined();
  });

  it('does not offer a flag that is already typed, in any case', () => {
    expect(words(['hello', '--ALL', '--to', 'here'], '-')).toStrictEqual(['--when']);
  });

  it('offers the values of the flag in front of the word, whatever the word is', () => {
    expect(words(['--to'], '')).toStrictEqual(['here', 'there']);
    expect(words(['x', '--TO'], 'th')).toStrictEqual(['here', 'there']);
  });

  it('offers nothing after a flag whose value is free-form, yet is its business', () => {
    expect(words(['--when'], '')).toStrictEqual([]);
  });

  it('leaves a word to the command when no flag is in front and it has no dash', () => {
    expect(words([], '')).toBeNull();
    expect(words(['--all'], 'x')).toBeNull();
    expect(words(['--to', 'here'], '')).toBeNull();
  });
});

describe(withoutFlags, () => {
  it('drops switches, and flags with the word they took', () => {
    const given = ['a', '--all', 'b', '--to', 'here', 'c', '--x'];

    expect(withoutFlags(FLAGS, given)).toStrictEqual(['a', 'b', 'c', '--x']);
  });

  it('keeps every word of a command with no flags', () => {
    expect(withoutFlags([], ['a', '--all'])).toStrictEqual(['a', '--all']);
  });
});
