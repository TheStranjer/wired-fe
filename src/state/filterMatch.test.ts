/** Tests for matching the reader's filters against one post (decision 15). */
import { describe, expect, it } from 'vitest';

import { isHidden, verdictOf } from './filterMatch';
import type { FilterContext, FilterV1 } from '../api/schemas/filter';
import type { Status } from '../api/schemas/status';
import { filterV1, serverFiltered } from '../test/filterDesk';
import { status } from '../test/fixtures';

const NOW = Date.parse('2026-12-05T00:00:00.000Z');

/** The titles the v1 `filters` collapse `post` with at home. */
function titles(post: Status, ...filters: readonly FilterV1[]): readonly string[] {
  return verdictOf(post, filters, { context: 'home', now: NOW })?.titles ?? [];
}

/** A post whose content is `html`. */
function saying(html: string, extras: Record<string, unknown> = {}): Status {
  return status('p', { content: html, ...extras });
}

const CONTEXTS: readonly FilterContext[] = ['home', 'notifications', 'public', 'thread', 'account'];

describe('v1 matching', () => {
  it.each(CONTEXTS)('applies a %s filter in that context only', (context) => {
    const filters = [filterV1('lain', { context: [context] })];
    const matched = CONTEXTS.filter(
      (here) => verdictOf(saying('lain'), filters, { context: here, now: NOW }) !== null,
    );

    expect(matched).toStrictEqual([context]);
  });

  it('matches nothing where the window has no context', () => {
    const looking = { context: null, now: NOW };

    expect(verdictOf(saying('lain'), [filterV1('lain')], looking)).toBeNull();
  });

  it('warns, naming every matching filter once, whatever the case', () => {
    const filters = [filterV1('LAIN'), filterV1('wired', { irreversible: true }), filterV1('LAIN')];

    expect(
      verdictOf(saying('Lain in the Wired'), filters, { context: 'home', now: NOW }),
    ).toStrictEqual({ hide: false, titles: ['LAIN', 'wired'], blur: false });
  });

  it('ignores expired and empty filters, and keeps those still running', () => {
    const post = saying('lain');

    expect(titles(post, filterV1('lain', { expires_at: '2026-12-04T00:00:00Z' }))).toStrictEqual(
      [],
    );
    expect(titles(post, filterV1(''))).toStrictEqual([]);
    expect(titles(post, filterV1('lain', { expires_at: '2026-12-06T00:00:00Z' }))).toStrictEqual([
      'lain',
    ]);
  });

  it.each([
    ['cat', 'concatenate', false],
    ['cat', 'a cat.', true],
    ['cat', 'cat_food', false],
    ['кот', 'котик', false],
    ['кот', 'мой кот!', true],
    ['été', 'répété', false],
    ['été', 'un été chaud', true],
  ])('bounds the whole word %s in "%s": %s', (phrase, text, matches) => {
    const post = saying(`<p>${text}</p>`);

    expect(titles(post, filterV1(phrase, { whole_word: true }))).toHaveLength(Number(matches));
    expect(titles(post, filterV1(phrase))).toHaveLength(1);
  });

  it('reads a phrase of regular-expression characters literally', () => {
    const filter = filterV1('(c++) [a.b]?', { whole_word: true });

    expect(titles(saying('I love (c++) [a.b]? yes'), filter)).toHaveLength(1);
    expect(titles(saying('I love c axb'), filter)).toHaveLength(0);
  });

  it('keeps the words of separate blocks apart and strips the markup', () => {
    const post = saying('<p>one</p><p>two<br>thr<span>ee</span></p>');

    expect(titles(post, filterV1('two', { whole_word: true }))).toHaveLength(1);
    expect(titles(post, filterV1('three', { whole_word: true }))).toHaveLength(1);
    expect(titles(post, filterV1('span'))).toHaveLength(0);
  });

  it('reads the content warning, the poll options and the media descriptions', () => {
    const post = saying('<p>x</p>', {
      spoiler_text: 'finale',
      poll: {
        id: '1',
        expired: false,
        multiple: false,
        votes_count: 0,
        options: [{ title: 'pineapple' }],
      },
      media_attachments: [
        { id: 'm', type: 'image', url: 'https://wired.example/m.png', description: 'a spider' },
        { id: 'n', type: 'image', url: 'https://wired.example/n.png' },
      ],
    });
    const found = ['finale', 'pineapple', 'spider'].map((word) => titles(post, filterV1(word)));

    expect(found).toStrictEqual([['finale'], ['pineapple'], ['spider']]);
  });

  it('matches the boosted post for a boost', () => {
    const boost = status('b', { content: '', reblog: saying('<p>original words</p>') });

    expect(titles(boost, filterV1('original'))).toStrictEqual(['original']);
  });
});

describe('server results', () => {
  it('take precedence over the v1 filters', () => {
    const post = serverFiltered('s', 'warn', { content: 'lain' });

    expect(titles(post, filterV1('lain'))).toStrictEqual(['Muted']);
  });

  it('are read off the boosted post for a boost', () => {
    const boost = status('b', { reblog: serverFiltered('s', 'warn') });

    expect(titles(boost)).toStrictEqual(['Muted']);
  });

  it.each([
    ['warn', { hide: false, titles: ['Muted'], blur: false }],
    ['hide', { hide: true, titles: [], blur: false }],
    ['blur', { hide: false, titles: [], blur: true }],
  ] as const)('turn %s into its verdict', (action, verdict) => {
    const post = serverFiltered('s', action);

    expect(verdictOf(post, [], { context: null, now: NOW })).toStrictEqual(verdict);
    expect(isHidden(post)).toBe(action === 'hide');
  });

  it('hide nothing that is not there', () => {
    expect(isHidden(null)).toBe(false);
    expect(isHidden(status('plain'))).toBe(false);
  });
});
