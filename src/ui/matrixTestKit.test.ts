/**
 * Tests for the Matrix sanitizer test helpers: `only` finds the one element,
 * and says so when the sanitizer left none.
 */
import { describe, expect, it } from 'vitest';

import { only } from './matrixTestKit';

describe(only, () => {
  it('returns the element that matches', () => {
    expect(only('<b>x</b>', 'b')).toHaveTextContent('x');
  });

  it('throws when the sanitized output has no such element', () => {
    expect(() => only('<script>x</script>', 'script')).toThrow('no script in the output');
  });
});
