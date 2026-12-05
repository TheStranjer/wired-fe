/**
 * The tabs of a profile window (Wired Droid's `ProfileTabs`): the words the
 * tab row, `/whois`, `/tab` and the saved desk spell them with. Which statuses
 * query each one sends is the profile slice's business.
 */

import type { FilterStep } from './notificationFilter';

/** Every tab, in the order the tab row shows them; the first is the default. */
export const PROFILE_TABS = ['posts', 'replies', 'media'] as const;

/** One of {@link PROFILE_TABS}. */
export type ProfileTab = (typeof PROFILE_TABS)[number];

/** The tab one step each way from every tab, wrapping at both ends. */
const NEIGHBOURS: Readonly<Record<ProfileTab, Readonly<Record<FilterStep, ProfileTab>>>> = {
  posts: { next: 'replies', prev: 'media' },
  replies: { next: 'media', prev: 'posts' },
  media: { next: 'posts', prev: 'replies' },
};

/** Whether {@link word} names a tab. */
export function isProfileTab(word: string): word is ProfileTab {
  const tabs: readonly string[] = PROFILE_TABS;
  return tabs.includes(word);
}

/** The tab one {@link step} from {@link current}. */
export function steppedProfileTab(current: ProfileTab, step: FilterStep): ProfileTab {
  return NEIGHBOURS[current][step];
}
