/**
 * Tests for where an answer may send the browser: http(s) URLs, the custom
 * schemes of native apps and the out-of-band URN. Schemes the browser runs or
 * renders itself (script, data, file...) and relative or malformed addresses
 * are refused.
 */
import { describe, expect, it } from 'vitest';

import { OOB_URI, redirectTarget } from './redirectTarget';

describe(redirectTarget, () => {
  it('accepts https and http URLs', () => {
    expect(redirectTarget('https://cool.example/cb?code=1')).toStrictEqual({
      kind: 'url',
      url: 'https://cool.example/cb?code=1',
    });
    expect(redirectTarget('http://localhost:3000/cb')).toStrictEqual({
      kind: 'url',
      url: 'http://localhost:3000/cb',
    });
  });

  it('accepts the out-of-band URN', () => {
    expect(redirectTarget(OOB_URI)).toStrictEqual({ kind: 'oob' });
  });

  it('accepts the custom schemes of native apps', () => {
    for (const uri of [
      'oauth2redirect://social.ree.chudsky/?code=abc&state=xyz',
      'myapp://callback',
    ]) {
      expect(redirectTarget(uri)).toStrictEqual({ kind: 'url', url: uri });
    }
  });

  it.each([
    'javascript:alert(1)',
    'JavaScript:alert(1)',
    ' javascript:alert(1)',
    'data:text/html,hi',
    'vbscript:x',
    'file:///etc/passwd',
    'blob:https://cool.example/1',
    'about:blank',
    'filesystem:https://cool.example/temporary/x',
    'urn:ietf:wg:oauth:2.0:oob:auto',
    '/relative',
    '',
  ])('refuses %j', (uri) => {
    expect(redirectTarget(uri)).toBeNull();
  });
});
