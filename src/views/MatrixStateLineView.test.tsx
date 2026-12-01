/** Tests for a Matrix state line in a room's log: the clock and the muted words. */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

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

  describe('a tombstone line', () => {
    const tombstone = {
      kind: 'state',
      eventId: '$t',
      sender: { userId: '@bob:wired.example', name: 'Bob' },
      ts: Date.UTC(2026, 0, 2, 23, 4),
      text: '* This room was replaced. Join the new room: !new:wired.example',
      membershipChange: null,
      replacementRoomId: '!new:wired.example',
    } as const;

    it('is a button that reports the replacement room and the sender', () => {
      const onJoin = vi.fn<(replacement: string, sender: string) => void>();
      render(<MatrixStateLineView clockFormat="24h" line={tombstone} onJoinReplacement={onJoin} />);

      fireEvent.click(screen.getByRole('button', { name: /Join the new room/ }));

      expect(onJoin).toHaveBeenCalledExactlyOnceWith('!new:wired.example', '@bob:wired.example');
    });

    it('is plain text when nothing says what joining does', () => {
      render(<MatrixStateLineView clockFormat="24h" line={tombstone} />);

      expect(screen.queryByRole('button')).toBeNull();
      expect(screen.getByText(/Join the new room/)).toBeInTheDocument();
    });
  });
});
