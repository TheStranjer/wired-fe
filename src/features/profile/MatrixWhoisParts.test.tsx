/**
 * Tests for the presence line of a Matrix whois: the state in words, the
 * user's status message after it as plain text, and unknown presence.
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { PresenceLine } from './MatrixWhoisParts';

describe(PresenceLine, () => {
  it('shows the status message after the state', () => {
    render(<PresenceLine presence={{ state: 'online', statusMsg: 'at lunch' }} />);

    expect(screen.getByText('Presence: online — at lunch')).toBeInTheDocument();
  });

  it('shows a status message that looks like HTML as text', () => {
    render(<PresenceLine presence={{ state: 'unavailable', statusMsg: '<b>brb</b>' }} />);

    expect(screen.getByText('Presence: away — <b>brb</b>')).toBeInTheDocument();
  });

  it.each([{ state: 'online' } as const, { state: 'online', statusMsg: '' } as const])(
    'shows the state alone for %j',
    (presence) => {
      render(<PresenceLine presence={presence} />);

      expect(screen.getByText('Presence: online')).toBeInTheDocument();
    },
  );

  it('says presence is unknown when there is none', () => {
    render(<PresenceLine presence={null} />);

    expect(screen.getByText('Presence: unknown')).toBeInTheDocument();
  });
});
