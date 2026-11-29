/**
 * Tests for PresenceDot (WFE-378): every state is a named image for screen
 * readers ("online", "away", "offline") and a different shape, so colour is
 * never the only cue (decision 16).
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { PresenceDot } from './PresenceDot';

describe(PresenceDot, () => {
  it.each([
    ['online', 'online', '●'],
    ['unavailable', 'away', '◐'],
    ['offline', 'offline', '○'],
  ] as const)('shows %s as "%s" with its own shape', (presence, name, shape) => {
    render(<PresenceDot presence={presence} />);

    expect(screen.getByRole('img', { name })).toHaveTextContent(shape);
  });
});
