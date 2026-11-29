/**
 * Tests that every call to `newTxnId` returns a fresh id.
 */
import { describe, expect, it } from 'vitest';

import { newTxnId } from './txnId';

describe(newTxnId, () => {
  it('returns a different id on every call', () => {
    const ids = Array.from({ length: 50 }, () => newTxnId());

    expect(new Set(ids).size).toBe(50);
  });

  it('returns a non-empty id made of URL-safe characters', () => {
    expect(newTxnId()).toMatch(/^[\w-]+$/u);
  });
});
