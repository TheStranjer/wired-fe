/**
 * Tests that a failed response's body is sorted by `errcode` into the typed
 * Matrix errors, keeping the extra keys of the codes that carry them.
 */
import { describe, expect, it } from 'vitest';

import { parseMatrixError } from './error';

describe(parseMatrixError, () => {
  it('reads M_LIMIT_EXCEEDED with its retry_after_ms', () => {
    const text = JSON.stringify({
      errcode: 'M_LIMIT_EXCEEDED',
      error: 'Too many requests',
      retry_after_ms: 2000,
    });

    expect(parseMatrixError(text)).toStrictEqual({
      type: 'limit-exceeded',
      errcode: 'M_LIMIT_EXCEEDED',
      message: 'Too many requests',
      retryAfterMs: 2000,
    });
  });

  it('reads M_LIMIT_EXCEEDED without a wait as null', () => {
    const text = JSON.stringify({ errcode: 'M_LIMIT_EXCEEDED', error: 'Slow down' });

    expect(parseMatrixError(text)).toMatchObject({ type: 'limit-exceeded', retryAfterMs: null });
  });

  it('reads M_UNKNOWN_TOKEN with soft_logout', () => {
    const text = JSON.stringify({
      errcode: 'M_UNKNOWN_TOKEN',
      error: 'Soft logged out',
      soft_logout: true,
    });

    expect(parseMatrixError(text)).toStrictEqual({
      type: 'unknown-token',
      errcode: 'M_UNKNOWN_TOKEN',
      message: 'Soft logged out',
      softLogout: true,
    });
  });

  it('reads M_UNKNOWN_TOKEN without soft_logout as a hard logout', () => {
    const text = JSON.stringify({
      errcode: 'M_UNKNOWN_TOKEN',
      error: 'Unrecognised access token.',
    });

    expect(parseMatrixError(text)).toMatchObject({ type: 'unknown-token', softLogout: false });
  });

  it.each([
    ['M_FORBIDDEN', 'forbidden'],
    ['M_NOT_FOUND', 'not-found'],
    ['M_UNKNOWN', 'unknown'],
  ])('reads %s', (errcode, type) => {
    const text = JSON.stringify({ errcode, error: 'Nope' });

    expect(parseMatrixError(text)).toStrictEqual({ type, errcode, message: 'Nope' });
  });

  it('keeps the errcode of any other code', () => {
    const text = JSON.stringify({ errcode: 'M_USER_IN_USE', error: 'Taken' });

    expect(parseMatrixError(text)).toStrictEqual({
      type: 'other',
      errcode: 'M_USER_IN_USE',
      message: 'Taken',
    });
  });

  it('uses the errcode as the message when the server sent none', () => {
    expect(parseMatrixError('{"errcode":"M_FORBIDDEN"}')).toMatchObject({ message: 'M_FORBIDDEN' });
  });

  it.each([['<html>Bad Gateway</html>'], [''], ['{"error":"no code"}'], ['[1]'], ['null']])(
    'returns null for the body %j',
    (text) => {
      expect(parseMatrixError(text)).toBeNull();
    },
  );
});
