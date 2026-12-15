/**
 * Tests for the admin config tuple translation: keyword lists, the typed reads
 * of both Connected entries over the recorded answers, and the entry a change
 * sends.
 */
import { describe, expect, it } from 'vitest';

import {
  type ConnectedAdmin,
  type ConnectedMode,
  type PeerCrawlAdmin,
  fromConfigs,
  keywordMap,
  tupleEntry,
} from './adminConfigWire';
import preB1Fixture from './fixtures/adminConfig/wired-pre-b1.json';
import wiredFixture from './fixtures/adminConfig/wired.json';

/** The budgets both recorded answers hold. */
const BUDGETS: PeerCrawlAdmin = {
  hourlyBudget: 600,
  frontierCap: 20_000,
  trendFetchTopN: 20,
  refreshHourlyBudget: 300,
  refreshSampleRatio: 0.25,
};

/** The `:connected` settings read from one subkey tuple. */
function connectedFrom(name: string, value: unknown): ConnectedAdmin | null {
  const entry = { group: ':wired', key: ':connected', value: [{ tuple: [name, value] }] };
  return fromConfigs([entry], false).connected;
}

describe(keywordMap, () => {
  it('maps tuples by subkey, with or without the colon', () => {
    const map = keywordMap([{ tuple: [':mode', 'crawl'] }, { tuple: ['frontier_cap', 5] }]);

    expect([...map]).toStrictEqual([
      ['mode', 'crawl'],
      ['frontier_cap', 5],
    ]);
  });

  it.each([null, 'crawl', 3, { tuple: [':mode', 'off'] }])('is empty for %j', (value) => {
    expect(keywordMap(value).size).toBe(0);
  });

  it('skips items that are not tuples', () => {
    const items = [null, 'x', {}, { tuple: ':mode' }, { tuple: [':mode'] }, { tuple: [1, 2] }];

    expect(keywordMap(items).size).toBe(0);
  });
});

describe(fromConfigs, () => {
  it('reads both entries of a Wired answer', () => {
    expect(fromConfigs(wiredFixture.configs, false)).toStrictEqual({
      connected: {
        mode: 'crawl',
        textEmbeddings: true,
        imageEmbeddings: false,
        learnedRanking: false,
      },
      peerCrawl: BUDGETS,
      needReboot: false,
    });
  });

  it('has no connected settings for an older server and ignores its enabled', () => {
    expect(fromConfigs(preB1Fixture.configs, true)).toStrictEqual({
      connected: null,
      peerCrawl: BUDGETS,
      needReboot: true,
    });
  });

  it('has neither when neither entry is there', () => {
    const other = { group: ':pleroma', key: ':connected', value: [] };

    expect(fromConfigs([other], false)).toStrictEqual({
      connected: null,
      peerCrawl: null,
      needReboot: false,
    });
  });

  it('reads wrong-typed subkeys as null', () => {
    const value = [
      { tuple: [':hourly_budget', '600'] },
      { tuple: [':frontier_cap', 1.5] },
      { tuple: [':refresh_sample_ratio', true] },
    ];
    const entry = { group: ':wired', key: ':peer_crawl', value };

    expect(fromConfigs([entry], false).peerCrawl).toStrictEqual({
      hourlyBudget: null,
      frontierCap: null,
      trendFetchTopN: null,
      refreshHourlyBudget: null,
      refreshSampleRatio: null,
    });
    expect(connectedFrom(':text_embeddings', 'true')?.textEmbeddings).toBeNull();
  });

  it.each<[unknown, ConnectedMode | null]>([
    [':crawl', 'crawl'],
    ['off', 'off'],
    [':passive', 'passive'],
    ['sometimes', null],
    [1, null],
  ])('reads the mode %j as %j', (sent, mode) => {
    expect(connectedFrom(':mode', sent)?.mode).toBe(mode);
  });
});

describe(tupleEntry, () => {
  it.each([
    [':connected', 'mode', 'passive'],
    [':connected', 'learned_ranking', true],
    [':peer_crawl', 'hourly_budget', 1000],
  ])('sets %s %s', (key, subkey, value) => {
    expect(tupleEntry(key, subkey, value)).toStrictEqual({
      group: ':wired',
      key,
      value: [{ tuple: [`:${subkey}`, value] }],
    });
  });
});
