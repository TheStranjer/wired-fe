/**
 * What a scrobble form may send: the title, length and link checks, and the
 * draft its fields stand for.
 */
import { describe, expect, it } from 'vitest';

import { canSend, isValidLink, listenDraft, titleLength } from './scrobbleDraft';
import { EMPTY_TRACK, type ScrobbleForm } from './scrobbleForm';

/** A sendable form changed by {@link patch}. */
function form(patch: Partial<ScrobbleForm> = {}): ScrobbleForm {
  return { ...EMPTY_TRACK, title: 'Duvet', sending: false, error: null, ...patch };
}

describe(titleLength, () => {
  it('counts characters, not UTF-16 units, of the trimmed title', () => {
    expect(titleLength('  ♪𝄞  ')).toBe(2);
  });
});

describe(isValidLink, () => {
  it.each(['', '   ', 'http://a.example', ' HTTPS://a.example/x '])('accepts %j', (link) => {
    expect(isValidLink(link)).toBe(true);
  });

  it.each(['a.example', 'ftp://a.example', 'https:a.example', 'http://', 'javascript:alert(1)'])(
    'refuses %j',
    (link) => {
      expect(isValidLink(link)).toBe(false);
    },
  );
});

describe(canSend, () => {
  it.each([
    {},
    { title: 'a'.repeat(255) },
    { length: '90' },
    { length: '3:45' },
    { length: '1:02:03' },
    { link: 'https://a.example' },
  ])('allows %j', (patch) => {
    expect(canSend(form(patch))).toBe(true);
  });

  it.each([
    { title: '' },
    { title: '   ' },
    { title: 'a'.repeat(256) },
    { length: '1:60' },
    { length: '9' },
    { length: '1:2:3:4' },
    { length: 'long' },
    { link: 'nope' },
    { sending: true },
  ])('refuses %j', (patch) => {
    expect(canSend(form(patch))).toBe(false);
  });
});

describe(listenDraft, () => {
  it('trims the fields and reads the length as milliseconds', () => {
    const draft = listenDraft(
      {
        link: ' https://a.example ',
        title: ' Duvet ',
        artist: ' bôa ',
        album: ' Twilight ',
        length: ' 3:23 ',
      },
      'unlisted',
    );

    expect(draft).toStrictEqual({
      title: 'Duvet',
      artist: 'bôa',
      album: 'Twilight',
      externalLink: 'https://a.example',
      lengthMs: 203_000,
      visibility: 'unlisted',
    });
  });

  it('names no length when none was typed', () => {
    expect(listenDraft({ ...EMPTY_TRACK, title: 'Duvet' }, 'public')).not.toHaveProperty(
      'lengthMs',
    );
  });
});
