/**
 * Tests for the pure half of the report dialog: the first draft, the post
 * rows, the remote domain and the report a draft sends.
 */
import { describe, expect, it } from 'vitest';

import { initialDraft, postOptions, remoteDomain, reportOf } from './reportDraft';
import type { ReportPost } from '../../state/report';
import { status } from '../../test/fixtures';

const ORIGIN = 'https://wired.example';

/** A post offered for a report. */
function offered(id: string, extras: Record<string, unknown>, checked = false): ReportPost {
  return { status: status(id, extras), origin: ORIGIN, checked };
}

const DRAFT = {
  posts: new Set<string>(),
  comment: '  spam  ',
  forward: true,
  category: 'violation',
  ruleIds: new Set(['2']),
} as const;

describe(initialDraft, () => {
  it('ticks the reported post, takes the comment and forwards nothing', () => {
    const posts = [offered('a', {}, true), offered('b', {})];
    const { account } = status('x');

    const draft = initialDraft({ windowId: 'w', accountKey: null, account, posts, comment: 'hi' });

    expect([...draft.posts]).toStrictEqual(['https://wired.example/n/a']);
    expect(draft).toMatchObject({ comment: 'hi', forward: false, category: 'other' });
  });
});

describe(postOptions, () => {
  it('shows the warning, else the words cut short, else the empty words', () => {
    const rows = postOptions(
      [
        offered('a', { spoiler_text: 'warning' }),
        offered('b', { content: `<p>${'y'.repeat(90)}</p>` }),
        offered('c', { content: '' }),
      ],
      '(no text)',
    );

    expect(rows.map((row) => row.label)).toStrictEqual([
      'warning',
      `${'y'.repeat(80)}…`,
      '(no text)',
    ]);
  });
});

describe(remoteDomain, () => {
  it.each([
    ['alice', null],
    ['alice@Wired.example', null],
    ['alice@other.example', 'other.example'],
  ])('reads %s as %s', (acct, domain) => {
    expect(remoteDomain(acct, ORIGIN)).toBe(domain);
  });
});

describe(reportOf, () => {
  it('is only the account for an empty draft on an instance without rules', () => {
    const facts = { accountId: '9', remote: false, hasRules: false, statusIds: [] };

    expect(JSON.parse(JSON.stringify(reportOf({ ...DRAFT, comment: ' ' }, facts)))).toStrictEqual({
      accountId: '9',
    });
  });

  it('carries posts, comment, forward, category and rules when they apply', () => {
    const facts = { accountId: '9', remote: true, hasRules: true, statusIds: ['1'] };

    expect(reportOf(DRAFT, facts)).toStrictEqual({
      accountId: '9',
      statusIds: ['1'],
      comment: 'spam',
      forward: true,
      category: 'violation',
      ruleIds: ['2'],
    });
    expect(reportOf({ ...DRAFT, category: 'spam' }, facts).ruleIds).toBeUndefined();
  });
});
