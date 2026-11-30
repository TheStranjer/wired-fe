/**
 * Tests for the trust mark before a Matrix nick (WFE-401): a grey and a red
 * shield with distinct shapes, each named by its reason in plain words (as
 * text alternative and tooltip), no mark for a clear shield, an open lock for
 * a message sent in the clear in an encrypted room, and `matrixShields` off
 * hiding the grey shield but never the red one or the open lock.
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { MatrixLineView } from './MatrixLineView';
import type { MatrixLine } from '../matrix/lines/types';
import { initialAppState } from '../state/appState';
import { DEFAULT_SETTINGS } from '../state/settings';
import { AppStateProvider } from '../state/StateContext';

/** A plain text line from Bob. */
const LINE: MatrixLine = {
  eventId: '$1',
  variant: 'text',
  sender: { userId: '@bob:wired.example', name: 'Bob' },
  ts: Date.UTC(2026, 0, 2, 23, 4),
  isOwn: false,
  pending: false,
  failed: false,
  redacted: false,
  edited: false,
  text: 'present day',
  unsafeHtml: null,
  replyTo: null,
};

/** The view of {@link line} with the grey shield shown unless {@link shields} is false. */
function view(line: Partial<MatrixLine>, shields = true): void {
  const initial = initialAppState({ ...DEFAULT_SETTINGS, matrixShields: shields });
  render(
    <AppStateProvider initial={initial}>
      <MatrixLineView
        accountKey={null}
        clockFormat="24h"
        density="lines"
        label={null}
        line={{ ...LINE, ...line }}
        onJump={vi.fn()}
        onReact={vi.fn()}
        reply={null}
      />
    </AppStateProvider>,
  );
}

describe('the trust mark of a Matrix line', () => {
  it.each([
    ['authenticity_not_guaranteed', "authenticity of this encrypted message can't be guaranteed"],
    ['unknown_device', 'unknown or was deleted'],
    ['unsigned_device', 'its owner has not verified'],
    ['unverified_identity', "identity you haven't verified"],
    ['verification_violation', 'verified identity has changed'],
    ['mismatched_sender', 'belongs to someone else'],
    ['other', "isn't fully trusted"],
  ] as const)('names the reason %s on a red shield', (reason, words) => {
    view({ trust: { shield: 'red', reason } });

    const mark = screen.getByRole('img', { name: new RegExp(words, 'u') });

    expect(mark).toHaveAttribute('title', mark.getAttribute('aria-label'));
  });

  it('shows a grey shield with its reason, before the nick', () => {
    view({ trust: { shield: 'grey', reason: 'authenticity_not_guaranteed' } });

    const mark = screen.getByRole('img', { name: /can't be guaranteed/u });

    expect(mark).toHaveTextContent('⛉');

    expect(mark.compareDocumentPosition(screen.getByTitle('@bob:wired.example'))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

  it('gives a red shield another shape than a grey one', () => {
    view({ trust: { shield: 'red', reason: 'unsigned_device' } });

    expect(screen.getByRole('img')).toHaveTextContent('⛊');
  });

  it('shows no mark for a clear shield or a line that was never encrypted', () => {
    view({ trust: { shield: 'none', reason: null } });
    view({});

    expect(screen.queryByRole('img')).toBeNull();
  });

  it('shows an open lock saying the message is not encrypted', () => {
    view({ unencrypted: true });

    expect(screen.getByRole('img', { name: /Not encrypted/u })).toHaveTextContent('🔓');
  });

  it('puts the mark before an emote, which has no nick', () => {
    view({ variant: 'emote', text: '* Bob waves', trust: { shield: 'red', reason: 'other' } });

    expect(screen.getByRole('img')).toBeInTheDocument();
    expect(screen.queryByTitle('@bob:wired.example')).toBeNull();
  });

  it('hides a grey shield when matrixShields is off', () => {
    view({ trust: { shield: 'grey', reason: 'unverified_identity' } }, false);

    expect(screen.queryByRole('img')).toBeNull();
  });

  it('still shows a red shield and the open lock when matrixShields is off', () => {
    view({ trust: { shield: 'red', reason: 'unknown_device' } }, false);
    view({ unencrypted: true }, false);

    expect(screen.getAllByRole('img')).toHaveLength(2);
  });
});
