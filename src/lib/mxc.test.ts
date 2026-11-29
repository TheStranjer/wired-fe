/** Tests for parsing Matrix content URIs. */
import { describe, expect, it } from 'vitest';

import { parseMxc } from './mxc';

describe(parseMxc, () => {
  it('reads the server and media id', () => {
    expect(parseMxc('mxc://matrix.example/AbC-123_x')).toStrictEqual({
      server: 'matrix.example',
      mediaId: 'AbC-123_x',
    });
  });

  it('keeps a port in the server', () => {
    expect(parseMxc('mxc://matrix.example:8448/abc')).toStrictEqual({
      server: 'matrix.example:8448',
      mediaId: 'abc',
    });
  });

  it('accepts an IPv6 literal', () => {
    expect(parseMxc('mxc://[::1]:8448/abc')).toStrictEqual({
      server: '[::1]:8448',
      mediaId: 'abc',
    });
  });

  it.each([
    'https://matrix.example/abc',
    'mxc://matrix.example',
    'mxc://matrix.example/',
    'mxc:///abc',
    'mxc://matrix.example/a/b',
    'mxc://matrix.example/abc?x=1',
    'mxc://matrix.example/abc#frag',
    'mxc://matrix.example/a b',
    'mxc://matrix.example/../etc',
    'mxc://matrix.example/a%2Fb',
    'mxc://mat rix.example/abc',
    'mxc://user@matrix.example/abc',
    'mxc://matrix.example:port/abc',
    'mxc://matrix.example:123456/abc',
    '',
  ])('refuses %j', (uri) => {
    expect(parseMxc(uri)).toBeNull();
  });
});
