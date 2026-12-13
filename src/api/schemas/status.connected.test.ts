/**
 * Tests for the Connected reasons on a parsed status: the recorded Connected
 * page carries them, and a status without a `wired` block, on any backend, has
 * no `connected_reasons` key.
 */
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { StatusListSchema, StatusSchema } from './status';
import connectedFixture from '../fixtures/connected/wired.json';
import mastodonFixture from '../fixtures/status/mastodon.json';
import pleromaFixture from '../fixtures/status/pleroma.json';
import wiredFixture from '../fixtures/status/wired.json';

describe('connected reasons of a status', () => {
  it("carries each post's reasons, without the ones it doesn't know", () => {
    const statuses = v.parse(StatusListSchema, connectedFixture.page);

    expect(statuses.map((status) => status.connected_reasons)).toStrictEqual([
      [{ kind: 'followed' }, { kind: 'social_proof', count: 3 }],
      [
        { kind: 'tag', tag: 'lain' },
        { kind: 'trending', domain: null },
        { kind: 'trending', domain: 'mastodon.example' },
      ],
      [{ kind: 'affinity' }, { kind: 'exploration' }, { kind: 'new_author' }, { kind: 'similar' }],
    ]);
  });

  it('does not keep the raw wired block', () => {
    const status = v.parse(StatusSchema, connectedFixture.page[0]);

    expect('wired' in status).toBe(false);
  });

  it.each([
    ['no wired block', wiredFixture],
    ['a null wired block', { ...wiredFixture, wired: null }],
    ['a Mastodon status', mastodonFixture],
    ['a Pleroma status', pleromaFixture],
  ])('adds no key for %s', (_case, wire) => {
    const status = v.parse(StatusSchema, wire);

    expect(status.id).toBe(wire.id);
    expect('connected_reasons' in status).toBe(false);
  });
});
