/**
 * Tests for the scope cover rule (WFE-518): wired-be's `grants`, applied to a
 * whole request.
 */
import { describe, expect, it } from 'vitest';

import { coversScopes, missingScopes } from './scopeCover';

const USUAL = ['read', 'write', 'follow', 'push'];
const DROID = [...USUAL, 'admin:read', 'admin:write'];

describe(coversScopes, () => {
  it.each([
    { held: USUAL, asked: USUAL },
    { held: ['read'], asked: ['read:accounts'] },
    { held: ['follow'], asked: ['read:follows', 'write:follows'] },
    { held: ['admin'], asked: ['admin:read:reports'] },
    { held: USUAL, asked: [] },
  ])('is true for $asked held as $held', ({ held, asked }) => {
    expect(coversScopes(held, asked)).toBe(true);
  });

  it.each([
    { held: ['admin:read'], asked: ['admin'] },
    { held: ['read'], asked: ['readx'] },
    { held: ['write'], asked: ['read:follows'] },
    { held: USUAL, asked: DROID },
  ])('is false for $asked held as $held', ({ held, asked }) => {
    expect(coversScopes(held, asked)).toBe(false);
  });
});

describe(missingScopes, () => {
  it('lists the asked scopes that are not covered, in asked order', () => {
    expect(missingScopes(USUAL, DROID)).toStrictEqual(['admin:read', 'admin:write']);
  });

  it('is empty when everything is covered', () => {
    expect(missingScopes(USUAL, ['read:statuses'])).toStrictEqual([]);
  });
});
