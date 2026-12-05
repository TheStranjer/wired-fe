/**
 * The three lists of a post's engagement window (WFE-458): who favourited it,
 * who boosted it and who reacted to it. Named here so every layer, down to the
 * window model, can speak of them.
 */

/** Which list an `engagement` window shows. */
export type EngagementTab = 'favourites' | 'boosts' | 'reactions';
