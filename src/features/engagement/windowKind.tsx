/**
 * The `engagement` window kind (decision 13, WFE-458): who favourited, boosted
 * or reacted to a post. Its ref is `{ kind: 'engagement', accountKey: <the
 * reading account>, target: <status id>, tab: 'favourites' | 'boosts' |
 * 'reactions' }` (src/state/engagementWindow), titled `who · [a3]`. Opened by
 * `/who`, the tallies of a card and its `⋯` menu. Plain text typed here posts
 * as the window's account (src/state/postAsWindowAccount).
 */

import { EngagementWindow } from './EngagementWindow';
import { postAsWindowAccount } from '../../state/postAsWindowAccount';
import type { WindowKindDefinition } from '../../state/windowKind';

/** The self-registered definition src/app/windowKinds.ts collects. */
export const windowKind: WindowKindDefinition = {
  kind: 'engagement',
  topic: (window) => window.title,
  Component: EngagementWindow,
  onPost: postAsWindowAccount,
};
