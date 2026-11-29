/**
 * Tests for the Matrix scope words: both spellings of the api and device
 * scopes get sentences, and anything else under `urn:matrix:` is listed
 * verbatim as other access.
 */
import { describe, expect, it } from 'vitest';

import { describeMatrixScope } from './matrixScope';

describe(describeMatrixScope, () => {
  it.each([
    ['urn:matrix:client:api:*', 'Use your Matrix account (urn:matrix:client:api:*)'],
    [
      'urn:matrix:org.matrix.msc2967.client:api:*',
      'Use your Matrix account (urn:matrix:org.matrix.msc2967.client:api:*)',
    ],
    [
      'urn:matrix:client:device:ABC-1.x_y~z',
      'Sign in as device ABC-1.x_y~z (urn:matrix:client:device:ABC-1.x_y~z)',
    ],
    [
      'urn:matrix:org.matrix.msc2967.client:device:DEV1',
      'Sign in as device DEV1 (urn:matrix:org.matrix.msc2967.client:device:DEV1)',
    ],
    ['urn:matrix:client:other', 'Other Matrix access (urn:matrix:client:other)'],
    ['urn:matrix:server:api:*', 'Other Matrix access (urn:matrix:server:api:*)'],
    ['urn:matrix:client:device:', 'Other Matrix access (urn:matrix:client:device:)'],
    [
      'urn:matrix:client:device:<img src=x onerror=alert(1)>',
      'Other Matrix access (urn:matrix:client:device:<img src=x onerror=alert(1)>)',
    ],
  ])('puts %j in words', (scope, words) => {
    expect(describeMatrixScope(scope)).toBe(words);
  });

  it('lists a device id over 255 characters as other access', () => {
    const scope = `urn:matrix:client:device:${'a'.repeat(256)}`;

    expect(describeMatrixScope(scope)).toBe(`Other Matrix access (${scope})`);
  });

  it('leaves scopes outside urn:matrix: alone', () => {
    expect(describeMatrixScope('read')).toBeNull();
  });
});
