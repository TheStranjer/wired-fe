/**
 * The notification filters (Wired Droid's `NotificationFilter`): the words a
 * notifications window can be filtered by, as the command, the chips and the
 * saved desk spell them. Which notification types each one asks a server for
 * is the API adapter's business (src/api/endpoints/notificationFilter).
 */

/** Every filter, in the order the chips show them. */
export const NOTIFICATION_FILTERS = [
  'all',
  'mentions',
  'boosts',
  'favourites',
  'follows',
  'polls',
  'reactions',
] as const;

/** One of {@link NOTIFICATION_FILTERS}. */
export type NotificationFilter = (typeof NOTIFICATION_FILTERS)[number];

/** The words that cycle a window's filter forward and back. */
export const FILTER_STEPS = ['next', 'prev'] as const;

/** One of {@link FILTER_STEPS}. */
export type FilterStep = (typeof FILTER_STEPS)[number];

/** Whether {@link word} names a filter. */
export function isNotificationFilter(word: string): word is NotificationFilter {
  const filters: readonly string[] = NOTIFICATION_FILTERS;
  return filters.includes(word);
}

/** Whether {@link word} asks to cycle the filter. */
export function isFilterStep(word: string): word is FilterStep {
  const steps: readonly string[] = FILTER_STEPS;
  return steps.includes(word);
}

/** The filter one {@link step} from {@link current} among {@link filters}, wrapping at both ends. */
export function steppedFilter(
  filters: readonly NotificationFilter[],
  current: NotificationFilter,
  step: FilterStep,
): NotificationFilter {
  const by = step === 'next' ? 1 : -1;
  const index = (filters.indexOf(current) + by + filters.length) % filters.length;
  return filters[index] ?? 'all';
}
