/**
 * Tests for the local copy of the default timeline: one choice per account,
 * and a stored value that does not read as one counts as none.
 */
import { describe, expect, it } from 'vitest';

import { readLocalDefault, writeLocalDefault } from './localDefaultTimeline';
import { fakeCommandContext } from '../test/commandContext';

describe(readLocalDefault, () => {
  it('is null before anything was chosen', () => {
    const store = fakeCommandContext().stores.settings;

    expect(readLocalDefault(store, 'lain')).toBeNull();
  });

  it('reads each account its own choice', () => {
    const store = fakeCommandContext().stores.settings;

    expect(writeLocalDefault(store, 'lain', 'local')).toBe(true);
    expect(writeLocalDefault(store, 'bob', 'trending')).toBe(true);

    expect(readLocalDefault(store, 'lain')).toBe('local');
    expect(readLocalDefault(store, 'bob')).toBe('trending');
  });

  it.each(['garbage', { lain: 'bubble' }, 7])('reads the stored value %j as null', (value) => {
    const store = fakeCommandContext().stores.settings;
    store.set('default-timeline', value);

    expect(readLocalDefault(store, 'lain')).toBeNull();
  });
});
