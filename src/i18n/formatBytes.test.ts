/** Tests for file sizes in the language in use. */
import { describe, expect, it } from 'vitest';

import { formatBytes } from './formatBytes';

describe(formatBytes, () => {
  it('writes a small size in bytes', () => {
    expect(formatBytes('en', 512)).toBe('512B');
  });

  it('steps up to kilobytes, megabytes and gigabytes', () => {
    expect(formatBytes('en', 1536)).toBe('1.5kB');
    expect(formatBytes('en', 5 * 1024 ** 2)).toBe('5MB');
    expect(formatBytes('en', 3 * 1024 ** 3)).toBe('3GB');
  });

  it('uses the digits of the language', () => {
    expect(formatBytes('de', 1536)).toContain('1,5');
  });
});
