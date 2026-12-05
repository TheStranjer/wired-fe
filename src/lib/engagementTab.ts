/**
 * The three lists of a post's engagement window (WFE-458): who favourited it,
 * who boosted it and who reacted to it. Named here so every layer, down to the
 * window model, can speak of them.
 */

import type { FilterStep } from './notificationFilter';

/** Which list an `engagement` window shows. */
export type EngagementTab = 'favourites' | 'boosts' | 'reactions';

/** The tab one step each way from every tab when all three are offered. */
const NEIGHBOURS: Readonly<Record<EngagementTab, Readonly<Record<FilterStep, EngagementTab>>>> = {
  favourites: { next: 'boosts', prev: 'reactions' },
  boosts: { next: 'reactions', prev: 'favourites' },
  reactions: { next: 'favourites', prev: 'boosts' },
};

/**
 * The tab one {@link step} from {@link current}, wrapping at both ends. Without
 * {@link reactions} there are two tabs, so either way is the other one.
 */
export function steppedEngagementTab(
  current: EngagementTab,
  step: FilterStep,
  reactions: boolean,
): EngagementTab {
  if (reactions) {
    return NEIGHBOURS[current][step];
  }
  return current === 'favourites' ? 'boosts' : 'favourites';
}
