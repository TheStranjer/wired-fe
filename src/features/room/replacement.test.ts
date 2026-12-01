/** Tests for the `/join` line that follows a replaced room (WFE-412). */
import { describe, expect, it } from 'vitest';

import { joinReplacementLine } from './replacement';

describe(joinReplacementLine, () => {
  it('joins the new room via the server of the sender', () => {
    expect(joinReplacementLine('!new:b.example', '@alice:a.example')).toBe(
      '/join !new:b.example via a.example',
    );
  });

  it('joins without a server when the sender has none', () => {
    expect(joinReplacementLine('!new:b.example', 'alice')).toBe('/join !new:b.example');
  });
});
