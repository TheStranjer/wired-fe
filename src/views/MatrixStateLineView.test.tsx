/** Tests for a Matrix state line in a room's log: the clock and the muted words. */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { MatrixStateLineView } from './MatrixStateLineView';

describe(MatrixStateLineView, () => {
  it('shows the clock and the text of the state line', () => {
    const { container } = render(
      <MatrixStateLineView
        clockFormat="24h"
        line={{
          kind: 'state',
          eventId: '$s',
          sender: { userId: '@bob:wired.example', name: 'Bob' },
          ts: Date.UTC(2026, 0, 2, 23, 4),
          text: '* Bob joined',
          membershipChange: 'joined',
          replacementRoomId: null,
        }}
      />,
    );

    expect(screen.getByText(/\* Bob joined/)).toBeInTheDocument();
    expect(container.querySelector('time')).toHaveAttribute('datetime', '2026-01-02T23:04:00.000Z');
  });
});
