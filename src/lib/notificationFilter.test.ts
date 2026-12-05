/** Tests for the notification filter words and how they cycle. */
import { describe, expect, it } from 'vitest';

import {
  NOTIFICATION_FILTERS,
  isFilterStep,
  isNotificationFilter,
  steppedFilter,
} from './notificationFilter';

describe('the notification filter words', () => {
  it('knows the filters and the steps, and nothing else', () => {
    expect(NOTIFICATION_FILTERS.every(isNotificationFilter)).toBe(true);
    expect(isNotificationFilter('next')).toBe(false);
    expect([isFilterStep('next'), isFilterStep('prev'), isFilterStep('all')]).toStrictEqual([
      true,
      true,
      false,
    ]);
  });

  it('steps forward and back, wrapping at both ends', () => {
    const filters = ['all', 'mentions', 'boosts'] as const;

    expect(steppedFilter(filters, 'all', 'next')).toBe('mentions');
    expect(steppedFilter(filters, 'boosts', 'next')).toBe('all');
    expect(steppedFilter(filters, 'all', 'prev')).toBe('boosts');
  });

  it('answers all when there is nothing to step through', () => {
    expect(steppedFilter([], 'polls', 'next')).toBe('all');
  });
});
