/**
 * Tests for the Scrobble schema (decision 23): the recorded Wired and Pleroma
 * fixtures, both spellings of the link and which one wins, nulls and absent
 * fields, an empty title kept, and a listen missing what is required.
 */
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { AccountSchema } from './account';
import { type Scrobble, ScrobbleSchema } from './scrobble';
import pleromaFixture from '../fixtures/scrobbles/pleroma.json';
import wiredFixture from '../fixtures/scrobbles/wired.json';

/** The account of the Wired fixture, as the wire carries it. */
const ACCOUNT = wiredFixture[0]?.account;

/** The required fields of a listen and nothing else. */
const BARE = { id: '1', account: ACCOUNT, title: 'Duvet', created_at: '2026-12-01T00:00:00.000Z' };

/** Parses {@link input}, failing the test on invalid input. */
function parse(input: unknown): Scrobble {
  return v.parse(ScrobbleSchema, input);
}

describe('the scrobble schema', () => {
  it('maps a Wired listen with external_link onto the internal shape', () => {
    expect(parse(wiredFixture[0])).toStrictEqual({
      id: '115214115781905200',
      account: v.parse(AccountSchema, ACCOUNT),
      title: 'Duvet',
      artist: 'bôa',
      album: 'Twilight',
      lengthMs: 203000,
      externalLink: 'https://music.example/tracks/duvet',
      source: null,
      createdAt: '2026-12-01T21:14:05.000Z',
    });
  });

  it('keeps nulls, and an empty title, as they are', () => {
    expect(parse(wiredFixture[1])).toMatchObject({
      title: '',
      artist: null,
      album: null,
      lengthMs: null,
      externalLink: null,
    });
  });

  it('maps a Pleroma listen with externalLink onto the same shape', () => {
    expect(parse(pleromaFixture[0])).toStrictEqual({
      id: '9wSongAcc00000000000001',
      account: v.parse(AccountSchema, pleromaFixture[0]?.account),
      title: 'Cyberia Mix',
      artist: 'DJ JJ',
      album: null,
      lengthMs: 180000,
      externalLink: 'https://music.example/tracks/cyberia-mix',
      source: null,
      createdAt: '2026-12-02T08:30:00.000Z',
    });
  });

  it.each([
    [374, 374_000],
    [0, null],
    [243_000, 243_000],
  ])('reads the wire length %j as %j ms', (length, lengthMs) => {
    expect(parse({ ...BARE, length }).lengthMs).toBe(lengthMs);
  });

  it.each([
    [{ external_link: 'https://a.example', externalLink: 'https://b.example' }, 'a'],
    [{ external_link: null, externalLink: 'https://b.example' }, 'b'],
  ])('prefers external_link when set: %o', (links, host) => {
    expect(parse({ ...BARE, ...links }).externalLink).toBe(`https://${host}.example`);
  });

  it('reads absent optional fields as null', () => {
    expect(parse(BARE)).toMatchObject({
      artist: null,
      album: null,
      lengthMs: null,
      externalLink: null,
      source: null,
    });
  });

  it.each([
    ['Spotify', 'Spotify'],
    [null, null],
    ['', null],
    ['  ', null],
  ])('reads the source %j as %j', (source, expected) => {
    expect(parse({ ...BARE, source }).source).toBe(expected);
  });

  it.each(['id', 'account', 'title', 'created_at'])('refuses a listen without %s', (key) => {
    const input = Object.fromEntries(Object.entries(BARE).filter(([name]) => name !== key));

    expect(v.safeParse(ScrobbleSchema, input).success).toBe(false);
  });
});
