/**
 * Tests for the verification window (WFE-399): each phase of a session
 * rendered (the request, ready, started, confirmed, done, cancelled), the
 * buttons calling the module's actions for the session, the window following
 * the session, and Close shutting the window. The emoji step and focus are in
 * ./VerificationWindow.emoji.test.
 */
import { act, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ACCOUNT_KEY,
  buttons,
  press,
  showUnknownWindow,
  showVerification,
  showWindowOf,
} from './windowHarness';
import { windowKind } from './windowKind';
import {
  accept,
  cancel,
  confirmMatch,
  reportMismatch,
  startEmoji,
} from '../../matrix/crypto/verification';
import { clearEntries } from '../../matrix/crypto/verificationStore';
import {
  SPEC_EMOJI,
  moveSession,
  roomSessionFor,
  sessionFor,
  sessionId,
} from '../../matrix/crypto/verificationTestKit';
import { initialAppState } from '../../state/appState';
import { PLACEMENT_PROBE, PlacementProbe } from '../../test/placementProbe';
import type { WindowState } from '../../windows/model';

vi.mock(import('../../matrix/crypto/verification'), async (importOriginal) => ({
  ...(await importOriginal()),
  accept: vi.fn(),
  cancel: vi.fn(),
  confirmMatch: vi.fn(),
  reportMismatch: vi.fn(),
  startEmoji: vi.fn(),
}));

const ID = sessionId(ACCOUNT_KEY);

describe('the verification window', () => {
  beforeEach(() => {
    for (const action of [accept, cancel, confirmMatch, reportMismatch, startEmoji]) {
      vi.mocked(action).mockReset().mockResolvedValue(null);
    }
  });

  afterEach(() => {
    clearEntries();
  });

  it('uses the window title as the topic line', () => {
    const win: WindowState = {
      id: 'v',
      ref: { kind: 'verification', accountKey: ACCOUNT_KEY, target: ID },
      title: 'verify @bob:example.org',
      unread: 0,
      highlight: false,
      display: {},
    };

    expect(windowKind.topic(win, initialAppState())).toBe('verify @bob:example.org');
  });

  it('says who wants to verify which device, with Accept and Decline', () => {
    showVerification(sessionFor(ACCOUNT_KEY));

    expect(screen.getByText('@bob:example.org wants to verify BOBDEVICE')).toBeVisible();
    expect(buttons()).toStrictEqual(['Accept', 'Decline']);
  });

  it('accepts the request', () => {
    showVerification(sessionFor(ACCOUNT_KEY));

    press('Accept');

    expect(accept).toHaveBeenCalledExactlyOnceWith(ID);
  });

  it('declines the request by cancelling it', () => {
    showVerification(sessionFor(ACCOUNT_KEY));

    press('Decline');

    expect(cancel).toHaveBeenCalledExactlyOnceWith(ID);
  });

  it('says who wants to verify the reader when no device is known', () => {
    showVerification(roomSessionFor(ACCOUNT_KEY));

    expect(screen.getByText('@bob:example.org wants to verify you')).toBeVisible();
  });

  it('waits for the answer of a request of ours, which can be cancelled', () => {
    showVerification(sessionFor(ACCOUNT_KEY, { direction: 'outgoing' }));

    expect(screen.getByText('Waiting for @bob:example.org to accept…')).toBeVisible();
    expect(buttons()).toStrictEqual(['Cancel']);

    press('Cancel');

    expect(cancel).toHaveBeenCalledExactlyOnceWith(ID);
  });

  it('offers to compare emoji once the session is ready', () => {
    showVerification(sessionFor(ACCOUNT_KEY, { phase: 'ready' }));

    expect(buttons()).toStrictEqual(['Compare emoji', 'Cancel']);

    press('Compare emoji');

    expect(startEmoji).toHaveBeenCalledExactlyOnceWith(ID);
  });

  it('can cancel a ready session', () => {
    showVerification(sessionFor(ACCOUNT_KEY, { phase: 'ready' }));

    press('Cancel');

    expect(cancel).toHaveBeenCalledExactlyOnceWith(ID);
  });

  it('waits for the other side while the emoji are not there yet', () => {
    showVerification(sessionFor(ACCOUNT_KEY, { phase: 'started' }));

    expect(screen.getByText('Waiting for @bob:example.org…')).toBeVisible();
    expect(buttons()).toStrictEqual(['Cancel']);
  });

  it('waits for the other side to confirm once we did', () => {
    showVerification(sessionFor(ACCOUNT_KEY, { phase: 'confirmed', emoji: SPEC_EMOJI }));

    expect(screen.getByText('Waiting for @bob:example.org to confirm…')).toBeVisible();
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('follows the session from one phase to the next', () => {
    const entry = showVerification(sessionFor(ACCOUNT_KEY));

    act(() => {
      moveSession(entry, sessionFor(ACCOUNT_KEY, { phase: 'ready' }));
    });

    expect(buttons()).toStrictEqual(['Compare emoji', 'Cancel']);
  });

  it('says Verified when done, and Close closes the window', () => {
    showVerification(sessionFor(ACCOUNT_KEY, { phase: 'done' }), <PlacementProbe />);

    expect(screen.getByText('Verified')).toBeVisible();
    expect(screen.getByRole('region', { name: PLACEMENT_PROBE })).toHaveTextContent(
      'floats: verify @bob:example.org',
    );

    press('Close');

    expect(screen.getByRole('region', { name: PLACEMENT_PROBE })).toHaveTextContent('floats: -');
  });

  it('gives the reason of a cancellation in words', () => {
    showVerification(
      sessionFor(ACCOUNT_KEY, { phase: 'cancelled', cancelReason: 'm.mismatched_sas' }),
    );

    expect(screen.getByText('Verification cancelled')).toBeVisible();
    expect(screen.getByText('The emoji did not match.')).toBeVisible();
    expect(buttons()).toStrictEqual(['Close']);
  });

  it('names a reason it does not know by its code', () => {
    showVerification(sessionFor(ACCOUNT_KEY, { phase: 'cancelled', cancelReason: 'x.odd' }));

    expect(screen.getByText('The verification was cancelled (x.odd).')).toBeVisible();
  });

  it('closes the window of a session the module no longer has', () => {
    showWindowOf(sessionFor(ACCOUNT_KEY), <PlacementProbe />);

    expect(screen.getByText('This verification is no longer available.')).toBeVisible();

    press('Close');

    expect(screen.getByRole('region', { name: PLACEMENT_PROBE })).toHaveTextContent('floats: -');
  });

  it('says the verification is gone', () => {
    showUnknownWindow();

    expect(screen.getByText('This verification is no longer available.')).toBeVisible();
  });
});
