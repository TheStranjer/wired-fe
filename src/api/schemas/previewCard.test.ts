/**
 * Tests for the preview card schema: the three backends' fixtures reaching one
 * shape, the defaults, the http(s) rule for both addresses, and the embed
 * fields that are never kept.
 */
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { PreviewCardSchema } from './previewCard';
import { StatusSchema } from './status';
import mastodonFixture from '../fixtures/status/mastodon.json';
import pleromaFixture from '../fixtures/status/pleroma.json';
import wiredFixture from '../fixtures/status/wired.json';

/** The card all three fixtures describe, as the app holds it. */
const CARD = {
  url: 'https://nxt.example/layer07',
  title: 'Layer 07: Society',
  description: 'Notes from the Wired.',
  providerName: 'nxt',
  image: 'https://nxt.example/card.png',
  type: 'link',
};

/** The same card on the wire, with only the fields Pleroma is sure to send. */
const WIRE = {
  url: CARD.url,
  title: CARD.title,
  description: CARD.description,
  provider_name: CARD.providerName,
  image: CARD.image,
  type: CARD.type,
};

describe('PreviewCard schema', () => {
  it.each([
    ['Wired', wiredFixture],
    ['Mastodon', mastodonFixture],
    ['Pleroma', pleromaFixture],
  ])('maps the card of the %s fixture to the one shape', (_name, fixture) => {
    expect(v.parse(StatusSchema, fixture).card).toStrictEqual(CARD);
  });

  it.each([
    ['absent', undefined],
    ['null', null],
    ['empty', ''],
    ['not http', 'data:image/png;base64,AAAA'],
  ])('has no image when it is %s', (_name, image) => {
    expect(v.parse(PreviewCardSchema, { ...WIRE, image })).toStrictEqual({
      ...CARD,
      image: null,
    });
  });

  it('defaults everything but the url', () => {
    expect(v.parse(PreviewCardSchema, { url: CARD.url })).toStrictEqual({
      url: CARD.url,
      title: CARD.url,
      description: '',
      providerName: 'nxt.example',
      image: null,
      type: 'link',
    });
  });

  it('reads an unknown type as a link and keeps a known one', () => {
    expect(v.parse(PreviewCardSchema, { ...WIRE, type: 'hologram' })?.type).toBe('link');
    expect(v.parse(PreviewCardSchema, { ...WIRE, type: 'video' })?.type).toBe('video');
  });

  it.each([
    ['null', null],
    ['not an object', 'card'],
    ['without a url', { title: 'x' }],
    ['with a script url', { ...WIRE, url: 'javascript:alert(1)' }],
    ['with a relative url', { ...WIRE, url: '/layer07' }],
  ])('is no card when it is %s', (_name, raw) => {
    expect(v.parse(PreviewCardSchema, raw)).toBeNull();
  });

  it('never keeps the embed fields', () => {
    const parsed = v.parse(PreviewCardSchema, {
      ...WIRE,
      html: '<iframe src="https://evil.example"></iframe>',
      embed_url: 'https://evil.example/embed',
    });

    expect(parsed).toStrictEqual(CARD);
  });
});
