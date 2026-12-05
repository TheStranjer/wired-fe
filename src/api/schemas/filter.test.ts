/** Tests for the filter schemas, against each backend's recorded shapes. */
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { FilterResultListSchema, FilterV1ListSchema } from './filter';
import { StatusSchema } from './status';
import mastodon from '../fixtures/filter/mastodon-status.json';
import pleroma from '../fixtures/filter/pleroma.json';
import wired from '../fixtures/filter/wired.json';

describe('the v1 filter list', () => {
  it('reads Wired and Pleroma lists into one shape', () => {
    expect(v.parse(FilterV1ListSchema, wired)).toStrictEqual(wired);
    expect(v.parse(FilterV1ListSchema, pleroma)).toStrictEqual([{ ...pleroma[0], id: '3' }]);
  });

  it('fills the defaults, drops unknown contexts and broken items', () => {
    const raw = [{ id: '1', phrase: 'a', context: ['home', 'moon'] }, { id: '2' }, null];

    expect(v.parse(FilterV1ListSchema, raw)).toStrictEqual([
      {
        id: '1',
        phrase: 'a',
        context: ['home'],
        whole_word: false,
        irreversible: false,
        expires_at: null,
      },
    ]);
  });
});

describe('a status filtered by the server', () => {
  it('keeps the Mastodon filter results', () => {
    expect(v.parse(StatusSchema, mastodon).filtered).toStrictEqual(mastodon.filtered);
  });

  it('leaves the key out when there is nothing in it', () => {
    expect(v.parse(StatusSchema, { ...mastodon, filtered: [] })).not.toHaveProperty('filtered');
    expect(v.parse(StatusSchema, { ...mastodon, filtered: null })).not.toHaveProperty('filtered');
  });

  it('reads an unknown action as warn and drops broken results', () => {
    const raw = [{ filter: { id: 1, title: 'x', filter_action: 'explode' } }, { filter: null }];

    expect(v.parse(FilterResultListSchema, raw)).toStrictEqual([
      {
        filter: { id: '1', title: 'x', context: [], filter_action: 'warn', expires_at: null },
        keyword_matches: null,
        status_matches: null,
      },
    ]);
  });
});
