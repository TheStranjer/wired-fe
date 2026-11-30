/**
 * Tests for reading the `file` object of an encrypted attachment: a good `v2`
 * file is read whole, and anything else a server might send is not a file.
 */
import { describe, expect, it } from 'vitest';

import { readEncryptedFile } from './attachmentFile';

const GOOD = {
  url: 'mxc://hs.example/abc',
  key: { kty: 'oct', key_ops: ['encrypt', 'decrypt'], alg: 'A256CTR', k: 'a', ext: true },
  iv: 'iv',
  hashes: { sha256: 'hash' },
  v: 'v2',
};

describe(readEncryptedFile, () => {
  it('reads a v2 file', () => {
    expect(readEncryptedFile(GOOD)).toStrictEqual(GOOD);
  });

  it('drops what v2 does not name', () => {
    const file = readEncryptedFile({ ...GOOD, extra: 1, hashes: { sha256: 'hash', md5: 'x' } });

    expect(file).toStrictEqual(GOOD);
  });

  it.each([
    ['not an object', 'file'],
    ['null', null],
    ['another version', { ...GOOD, v: 'v1' }],
    ['no url', { ...GOOD, url: undefined }],
    ['a url that is not mxc', { ...GOOD, url: 'https://hs.example/abc' }],
    ['a url that is not text', { ...GOOD, url: 5 }],
    ['no iv', { ...GOOD, iv: undefined }],
    ['no key', { ...GOOD, key: undefined }],
    ['a key of another kind', { ...GOOD, key: { ...GOOD.key, kty: 'RSA' } }],
    ['a key of another algorithm', { ...GOOD, key: { ...GOOD.key, alg: 'A128CTR' } }],
    ['a key without k', { ...GOOD, key: { ...GOOD.key, k: undefined } }],
    ['no hashes', { ...GOOD, hashes: undefined }],
    ['hashes without sha256', { ...GOOD, hashes: {} }],
  ])('refuses %s', (_name, value) => {
    expect(readEncryptedFile(value)).toBeNull();
  });
});
