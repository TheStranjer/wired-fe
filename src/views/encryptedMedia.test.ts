/** Tests for the keys of encrypted attachments the views hold (WFE-395): what a line gives the loader, and the registry a media window reads. */
import { describe, expect, it } from 'vitest';

import { fileSource, openedSource, rememberOpened, thumbnailSource } from './encryptedMedia';
import { lineMedia } from './matrixMediaHarness';

const FILE = {
  url: 'mxc://hs.example/em1',
  key: { kty: 'oct', key_ops: ['encrypt', 'decrypt'], alg: 'A256CTR', k: 'a', ext: true },
  iv: 'iv',
  hashes: { sha256: 'hash' },
  v: 'v2',
} as const;

describe('the sources of a media line', () => {
  it('has none for a plain file and a plain thumbnail', () => {
    const media = lineMedia('image', { thumbnailUrl: 'mxc://hs.example/t' });

    expect(fileSource(media)).toBeNull();
    expect(thumbnailSource(media)).toBeNull();
  });

  it('has the key and content type of an encrypted file', () => {
    const media = lineMedia('image', { file: FILE, mimetype: 'image/png' });

    expect(fileSource(media)).toStrictEqual({ file: FILE, mimetype: 'image/png' });
  });

  it('has the key and content type of an encrypted thumbnail, null without one', () => {
    const typed = lineMedia('image', { thumbnailFile: FILE, thumbnailMimetype: 'image/jpeg' });
    const untyped = lineMedia('image', { thumbnailFile: FILE });

    expect(thumbnailSource(typed)).toStrictEqual({ file: FILE, mimetype: 'image/jpeg' });
    expect(thumbnailSource(untyped)).toStrictEqual({ file: FILE, mimetype: null });
  });
});

describe('the registry of opened files', () => {
  it('gives back the key a line left, by address', () => {
    rememberOpened(lineMedia('image', { url: 'mxc://hs.example/em2', file: FILE }));

    expect(openedSource('mxc://hs.example/em2')).toStrictEqual({ file: FILE, mimetype: null });
  });

  it('remembers nothing of a plain file', () => {
    rememberOpened(lineMedia('image', { url: 'mxc://hs.example/em3' }));

    expect(openedSource('mxc://hs.example/em3')).toBeNull();
  });
});
