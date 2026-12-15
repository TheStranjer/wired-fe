/**
 * Tests for the client-side ranges of the Connected admin settings: the bounds
 * of every subkey pass, anything outside them is refused with a message.
 */
import { describe, expect, it } from 'vitest';

import { rangeRefusal } from './adminConfigRange';

describe(rangeRefusal, () => {
  it.each([
    ['mode', 'off'],
    ['text_embeddings', true],
    ['image_embeddings', false],
    ['learned_ranking', true],
    ['hourly_budget', 0],
    ['frontier_cap', 100_000],
    ['trend_fetch_top_n', 40],
    ['refresh_hourly_budget', 10_000],
    ['refresh_sample_ratio', 0.25],
    ['newer_setting', 'anything'],
  ])('lets %s be %j', (subkey, value) => {
    expect(rangeRefusal(subkey, value)).toBeNull();
  });

  it.each([
    ['mode', 'sometimes', 'mode must be off, passive or crawl'],
    ['learned_ranking', 'yes', 'learned_ranking must be a boolean'],
    ['hourly_budget', 10_001, 'hourly_budget must be an integer between 0 and 10000'],
    ['frontier_cap', -1, 'frontier_cap must be an integer between 0 and 100000'],
    ['trend_fetch_top_n', 1.5, 'trend_fetch_top_n must be an integer between 0 and 40'],
    ['refresh_sample_ratio', 1.01, 'refresh_sample_ratio must be a number between 0 and 1'],
    ['refresh_sample_ratio', '1', 'refresh_sample_ratio must be a number between 0 and 1'],
  ])('refuses %s as %j', (subkey, value, message) => {
    expect(rangeRefusal(subkey, value)).toBe(message);
  });
});
