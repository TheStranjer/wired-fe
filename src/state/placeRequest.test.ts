/**
 * Tests for making and clearing what `/place` asks of the shell (decision 22).
 */
import { describe, expect, it } from 'vitest';

import { type PlaceRequest, placeRequestReducer } from './placeRequest';

const REQUEST: PlaceRequest = { kind: 'check', windowId: 'status' };

describe(placeRequestReducer, () => {
  it('makes and clears a request', () => {
    const made = placeRequestReducer(
      { placeRequest: null },
      { type: 'placeRequest', request: REQUEST },
    );

    expect(made.placeRequest).toBe(REQUEST);
    expect(
      placeRequestReducer(made, { type: 'placeRequest', request: null }).placeRequest,
    ).toBeNull();
  });

  it('keeps the same state when nothing changes', () => {
    const state = { placeRequest: null };

    expect(placeRequestReducer(state, { type: 'placeRequest', request: null })).toBe(state);
  });
});
