/** Tests for the media of Matrix message lines: each msgtype, its `info`, and what is not media. */
import { describe, expect, it } from 'vitest';

import { applyEdit } from './applyEdit';
import { ME, messageEvent, roster, sent } from './lineFixtures';
import { shapeOf } from './media';
import { toLine } from './toLine';

const MEMBERS = roster({ [ME]: 'Lain' });

describe(shapeOf, () => {
  it.each([
    ['m.image', 'image'],
    ['m.video', 'video'],
    ['m.audio', 'audio'],
    ['m.file', 'file'],
  ] as const)('reads %s as a %s line with its address', (msgtype, kind) => {
    const shape = shapeOf({ msgtype, body: 'x', url: 'mxc://hs.example/abc' });

    expect(shape.variant).toBe(kind);
    expect(shape.media).toMatchObject({ kind, url: 'mxc://hs.example/abc', name: 'x' });
  });

  it('reads the info of an image', () => {
    const shape = shapeOf({
      msgtype: 'm.image',
      body: 'cat.png',
      url: 'mxc://hs.example/abc',
      info: {
        mimetype: 'image/png',
        size: 1024,
        w: 640,
        h: 480,
        thumbnail_url: 'mxc://hs.example/thumb',
      },
    });

    expect(shape.media).toStrictEqual({
      kind: 'image',
      url: 'mxc://hs.example/abc',
      name: 'cat.png',
      mimetype: 'image/png',
      size: 1024,
      width: 640,
      height: 480,
      thumbnailUrl: 'mxc://hs.example/thumb',
    });
  });

  it('prefers the filename to the body as the name', () => {
    const shape = shapeOf({
      msgtype: 'm.file',
      body: 'a caption',
      filename: 'notes.pdf',
      url: 'mxc://hs.example/abc',
    });

    expect(shape.media?.name).toBe('notes.pdf');
  });

  it('leaves out what info does not hold or holds wrongly', () => {
    const shape = shapeOf({
      msgtype: 'm.image',
      url: 'mxc://hs.example/abc',
      info: {
        mimetype: 5,
        size: -1,
        w: 'wide',
        h: Number.NaN,
        thumbnail_url: 'https://x.example/y',
      },
    });

    expect(shape.media).toStrictEqual({
      kind: 'image',
      url: 'mxc://hs.example/abc',
      name: '',
      mimetype: null,
      size: null,
      width: null,
      height: null,
      thumbnailUrl: null,
    });
  });

  it('reads a message with no info object', () => {
    expect(
      shapeOf({ msgtype: 'm.image', url: 'mxc://hs.example/abc', info: 'bad' }).media,
    ).toMatchObject({ mimetype: null, size: null });
  });

  it.each([
    ['no url', { msgtype: 'm.image', body: 'x' }],
    ['a url that is not mxc', { msgtype: 'm.image', body: 'x', url: 'https://hs.example/a' }],
    ['a url that is not text', { msgtype: 'm.image', body: 'x', url: 5 }],
    [
      'an encrypted file only',
      { msgtype: 'm.image', body: 'x', file: { url: 'mxc://hs.example/a' } },
    ],
  ])('has no media for %s', (_name, content) => {
    expect(shapeOf(content)).toStrictEqual({ variant: 'unsupported', media: null });
  });

  it('has no media for a text message', () => {
    expect(shapeOf({ msgtype: 'm.text', body: 'hi', url: 'mxc://hs.example/abc' })).toStrictEqual({
      variant: 'text',
      media: null,
    });
  });
});

describe('a media line', () => {
  const content = { msgtype: 'm.image', body: 'cat.png', url: 'mxc://hs.example/abc' };

  it('carries the media and the body as text', () => {
    const line = toLine(sent(messageEvent('$a', content)), MEMBERS, ME);

    expect(line).toMatchObject({
      variant: 'image',
      text: 'cat.png',
      media: { kind: 'image', url: 'mxc://hs.example/abc' },
    });
  });

  it('has no media once redacted', () => {
    const entry = { ...sent(messageEvent('$a', content)), redacted: true };
    const line = toLine(entry, MEMBERS, ME);

    expect(line).toMatchObject({ variant: 'text', redacted: true });
    expect(line).not.toHaveProperty('media');
  });

  it('keeps its media when edited', () => {
    const line = toLine(sent(messageEvent('$a', content)), MEMBERS, ME);
    const edit = messageEvent('$e', {
      msgtype: 'm.text',
      body: '* new caption',
      'm.new_content': { msgtype: 'm.image', body: 'new caption' },
      'm.relates_to': { rel_type: 'm.replace', event_id: '$a' },
    });

    const lines = line === null ? [] : applyEdit([line], edit);

    expect(lines[0]).toMatchObject({ text: 'new caption', edited: true, media: { kind: 'image' } });
  });
});
