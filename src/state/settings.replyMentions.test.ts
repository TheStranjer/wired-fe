/**
 * Tests for the `replyMentionsInBody` setting (WFE-477): off by default, read
 * back from storage, filled in for a stored blob that predates it, and counted
 * as a change by {@link sameSettings}.
 */
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { sameSettings } from './sameSettings';
import { DEFAULT_SETTINGS, SettingsSchema } from './settings';

describe('the replyMentionsInBody setting', () => {
  it('is off by default', () => {
    expect(DEFAULT_SETTINGS.replyMentionsInBody).toBe(false);
  });

  it('is read back from storage', () => {
    expect(v.parse(SettingsSchema, { replyMentionsInBody: true }).replyMentionsInBody).toBe(true);
    expect(v.safeParse(SettingsSchema, { replyMentionsInBody: 'yes' }).success).toBe(false);
  });

  it('is filled in for a stored blob without the key', () => {
    expect(v.parse(SettingsSchema, { theme: 'lain' }).replyMentionsInBody).toBe(false);
  });

  it('makes two settings records differ', () => {
    expect(sameSettings(DEFAULT_SETTINGS, { ...DEFAULT_SETTINGS, replyMentionsInBody: true })).toBe(
      false,
    );
  });
});
