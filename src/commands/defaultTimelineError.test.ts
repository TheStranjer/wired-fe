/**
 * Tests for the words `/default` gives for each failure.
 */
import { describe, expect, it } from 'vitest';

import { describeDefaultError } from './defaultTimelineError';
import type { SettingsStoreError } from '../api/endpoints/settingsStore';
import { describeApiError } from '../api/errors';

const OTHER: SettingsStoreError = { kind: 'http', status: 500, message: 'Boom' };

describe(describeDefaultError, () => {
  it.each([
    ['forbidden', 'this login may not use the settings store. Log in again to grant access'],
    ['tooLarge', 'the server says its settings are too large to store'],
    ['unsupported', 'the server has no settings store'],
  ] as const)('words %s', (kind, text) => {
    expect(describeDefaultError({ kind })).toBe(text);
  });

  it('words another failure as the API error it is', () => {
    expect(describeDefaultError(OTHER)).toBe(describeApiError(OTHER));
  });
});
