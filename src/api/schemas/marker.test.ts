/**
 * Tests for the marker schema (decision 22) against the recorded Wired,
 * Mastodon and Pleroma fixtures: all three map onto the same shape, absent
 * timelines stay absent and `pleroma.unread_count` is optional.
 */
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { type Marker, MarkersSchema } from './marker';
import mastodonFixture from '../fixtures/markers/mastodon.json';
import pleromaFixture from '../fixtures/markers/pleroma.json';
import wiredFixture from '../fixtures/markers/wired.json';

const MARKER: Marker = { last_read_id: '1', version: 1, updated_at: '2026-12-01T18:04:12.000Z' };

describe('marker schema', () => {
  it.each([
    ['Wired', wiredFixture],
    ['Mastodon', mastodonFixture],
    ['Pleroma', pleromaFixture],
  ])('maps the %s answer onto the internal shape unchanged', (_backend, fixture) => {
    expect(v.parse(MarkersSchema, fixture)).toStrictEqual(fixture);
  });

  it('leaves a timeline without a marker absent', () => {
    expect(Object.keys(v.parse(MarkersSchema, pleromaFixture))).toStrictEqual(['notifications']);
    expect(v.parse(MarkersSchema, {})).toStrictEqual({});
  });

  it('takes a marker with or without pleroma.unread_count', () => {
    expect(v.parse(MarkersSchema, { home: MARKER }).home).toStrictEqual(MARKER);
    expect(v.parse(MarkersSchema, pleromaFixture).notifications?.pleroma?.unread_count).toBe(5);
  });

  it.each([
    ['a numeric id', { ...MARKER, last_read_id: 1 }],
    ['a negative version', { ...MARKER, version: -1 }],
    ['no update time', { last_read_id: '1', version: 1 }],
  ])('refuses %s', (_name, marker) => {
    expect(v.safeParse(MarkersSchema, { home: marker }).success).toBe(false);
  });
});
