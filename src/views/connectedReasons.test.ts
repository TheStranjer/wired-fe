/**
 * Tests for the words of the Connected timeline's reasons: each kind's, and the
 * line made of the first two.
 */
import { describe, expect, it } from 'vitest';

import { reasonText, reasonWords } from './connectedReasons';
import type { ConnectedReason } from '../api/schemas/connectedReason';
import { t } from '../i18n/translate';

/** Every reason, both counts and both trending forms, with its words. */
const WORDS: [string, ConnectedReason, string][] = [
  ['followed', { kind: 'followed' }, 'you follow them'],
  ['affinity', { kind: 'affinity' }, 'you often interact with them'],
  ['one person', { kind: 'social_proof', count: 1 }, '1 person you follow interacted'],
  ['three people', { kind: 'social_proof', count: 3 }, '3 people you follow interacted'],
  ['tag', { kind: 'tag', tag: 'wired' }, 'tagged #wired'],
  ['trending here', { kind: 'trending', domain: null }, 'trending here'],
  ['trending away', { kind: 'trending', domain: 'm.example' }, 'trending on m.example'],
  ['exploration', { kind: 'exploration' }, 'something new to explore'],
  ['new author', { kind: 'new_author' }, 'a new voice'],
  ['similar', { kind: 'similar' }, 'similar to what you like'],
];

describe(reasonWords, () => {
  it.each(WORDS)('words %s', (...[, reason, words]) => {
    expect(reasonWords(reason, t)).toBe(words);
  });
});

describe(reasonText, () => {
  it('draws one reason alone', () => {
    expect(reasonText([{ kind: 'followed' }], t)).toBe('> you follow them');
  });

  it('keeps the first two of three reasons', () => {
    const reasons: ConnectedReason[] = [
      { kind: 'followed' },
      { kind: 'new_author' },
      { kind: 'exploration' },
    ];

    expect(reasonText(reasons, t)).toBe('> you follow them · a new voice');
  });

  it('draws nothing without reasons', () => {
    expect(reasonText([], t)).toBeNull();
  });
});
