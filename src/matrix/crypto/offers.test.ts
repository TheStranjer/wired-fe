/**
 * Tests for the automatic offers made in a page session (WFE-409): each kind
 * is allowed once per account until the page reloads.
 */
import { beforeEach, describe, expect, it } from 'vitest';

import { claimOffer, resetOffers } from './offers';

describe(claimOffer, () => {
  beforeEach(() => {
    resetOffers();
  });

  it('allows an offer once per kind and account', () => {
    expect([
      claimOffer('recovery', 'a'),
      claimOffer('recovery', 'a'),
      claimOffer('recovery', 'b'),
      claimOffer('verifyDevice', 'a'),
    ]).toStrictEqual([true, false, true, true]);
  });

  it('allows it again once the page reloads', () => {
    claimOffer('recovery', 'a');
    resetOffers();

    expect(claimOffer('recovery', 'a')).toBe(true);
  });
});
