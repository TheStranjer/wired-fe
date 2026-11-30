/** Tests for the media of an encrypted attachment (WFE-395): `file` and `info.thumbnail_file` in place of `url` and `thumbnail_url`. */
import { describe, expect, it } from 'vitest';

import { shapeOf } from './media';

/** A `v2` file object stored at {@link url}. */
function fileAt(url: string): Record<string, unknown> {
  return {
    url,
    key: { kty: 'oct', key_ops: ['encrypt', 'decrypt'], alg: 'A256CTR', k: 'a', ext: true },
    iv: 'iv',
    hashes: { sha256: 'hash' },
    v: 'v2',
  };
}

describe('the media of an encrypted attachment', () => {
  it('reads the address and the key from file, and the content type from info', () => {
    const shape = shapeOf({
      msgtype: 'm.file',
      body: 'notes.pdf',
      file: fileAt('mxc://hs.example/enc'),
      info: { mimetype: 'application/pdf', size: 12 },
    });

    expect(shape.variant).toBe('file');
    expect(shape.media).toStrictEqual({
      kind: 'file',
      url: 'mxc://hs.example/enc',
      file: fileAt('mxc://hs.example/enc'),
      name: 'notes.pdf',
      mimetype: 'application/pdf',
      size: 12,
      width: null,
      height: null,
      thumbnailUrl: null,
    });
  });

  it('reads the encrypted thumbnail with its content type', () => {
    const shape = shapeOf({
      msgtype: 'm.image',
      body: 'cat.png',
      file: fileAt('mxc://hs.example/full'),
      info: {
        thumbnail_file: fileAt('mxc://hs.example/thumb'),
        thumbnail_info: { mimetype: 'image/jpeg' },
      },
    });

    expect(shape.media).toMatchObject({
      url: 'mxc://hs.example/full',
      thumbnailUrl: 'mxc://hs.example/thumb',
      thumbnailFile: fileAt('mxc://hs.example/thumb'),
      thumbnailMimetype: 'image/jpeg',
    });
  });

  it('has no thumbnail content type when thumbnail_info is missing', () => {
    const shape = shapeOf({
      msgtype: 'm.image',
      file: fileAt('mxc://hs.example/full'),
      info: { thumbnail_file: fileAt('mxc://hs.example/thumb') },
    });

    expect(shape.media).toMatchObject({ thumbnailMimetype: null });
  });

  it('prefers the file to a url the message also holds', () => {
    const shape = shapeOf({
      msgtype: 'm.image',
      url: 'mxc://hs.example/plain',
      file: fileAt('mxc://hs.example/enc'),
    });

    expect(shape.media?.url).toBe('mxc://hs.example/enc');
  });

  it('reads a plain file next to an encrypted thumbnail', () => {
    const shape = shapeOf({
      msgtype: 'm.image',
      url: 'mxc://hs.example/plain',
      info: { thumbnail_file: fileAt('mxc://hs.example/thumb') },
    });

    expect(shape.media).toMatchObject({ url: 'mxc://hs.example/plain' });
    expect(shape.media).not.toHaveProperty('file');
  });

  it('has no media for a file that is not v2', () => {
    const shape = shapeOf({
      msgtype: 'm.image',
      file: { ...fileAt('mxc://hs.example/a'), v: 'v1' },
    });

    expect(shape).toStrictEqual({ variant: 'unsupported', media: null });
  });
});
