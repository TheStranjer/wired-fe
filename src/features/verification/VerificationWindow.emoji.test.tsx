/**
 * Tests for the emoji step of the verification window (WFE-399): the seven
 * emoji as a list named by what they are called, the two answers calling the
 * module, an action that fails, and focus moving into the window when it opens
 * and back to it when a phase takes the focused button away.
 */
import { act, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ACCOUNT_KEY, buttons, press, showVerification } from './windowHarness';
import {
  accept,
  cancel,
  confirmMatch,
  reportMismatch,
  startEmoji,
} from '../../matrix/crypto/verification';
import { clearEntries } from '../../matrix/crypto/verificationStore';
import {
  SPEC_EMOJI as EMOJI,
  moveSession,
  sessionFor,
  sessionId,
} from '../../matrix/crypto/verificationTestKit';

vi.mock(import('../../matrix/crypto/verification'), async (importOriginal) => ({
  ...(await importOriginal()),
  accept: vi.fn(),
  cancel: vi.fn(),
  confirmMatch: vi.fn(),
  reportMismatch: vi.fn(),
  startEmoji: vi.fn(),
}));

const ID = sessionId(ACCOUNT_KEY);

describe('the verification window with emoji and focus', () => {
  beforeEach(() => {
    for (const action of [accept, cancel, confirmMatch, reportMismatch, startEmoji]) {
      vi.mocked(action).mockReset().mockResolvedValue(null);
    }
  });

  afterEach(() => {
    clearEntries();
  });

  it('lists the seven emoji, each with its name', () => {
    showVerification(sessionFor(ACCOUNT_KEY, { phase: 'showingEmoji', emoji: EMOJI }));

    const list = screen.getByRole('list', { name: 'The seven emoji to compare' });
    const rows = within(list).getAllByRole('listitem');

    expect(rows.map((row) => row.textContent)).toStrictEqual([
      '🐶Dog',
      '🐱Cat',
      '🦁Lion',
      '🐶Dog',
      '👍Thumbs up',
      '💡Light bulb',
      '🔑Key',
    ]);
  });

  it('hides the glyphs from assistive technology, so the name is what is read', () => {
    showVerification(sessionFor(ACCOUNT_KEY, { phase: 'showingEmoji', emoji: EMOJI }));

    for (const glyph of screen.getAllByText('🐶')) {
      expect(glyph).toHaveAttribute('aria-hidden', 'true');
    }

    expect(screen.getAllByText('Dog')).toHaveLength(2);
  });

  it('asks whether they match, and confirms when they do', () => {
    showVerification(sessionFor(ACCOUNT_KEY, { phase: 'showingEmoji', emoji: EMOJI }));

    expect(buttons()).toStrictEqual(['They match', "They don't match"]);

    press('They match');

    expect(confirmMatch).toHaveBeenCalledExactlyOnceWith(ID);
    expect(reportMismatch).not.toHaveBeenCalled();
  });

  it('reports a mismatch when they do not', () => {
    showVerification(sessionFor(ACCOUNT_KEY, { phase: 'showingEmoji', emoji: EMOJI }));

    press("They don't match");

    expect(reportMismatch).toHaveBeenCalledExactlyOnceWith(ID);
    expect(confirmMatch).not.toHaveBeenCalled();
  });

  it('shows an empty list when the machine has no emoji yet', () => {
    showVerification(sessionFor(ACCOUNT_KEY, { phase: 'showingEmoji' }));

    expect(within(screen.getByRole('list')).queryAllByRole('listitem')).toHaveLength(0);
  });

  it('keeps going when an action fails', async () => {
    vi.mocked(confirmMatch).mockRejectedValue(new Error('machine closed'));
    showVerification(sessionFor(ACCOUNT_KEY, { phase: 'showingEmoji', emoji: EMOJI }));

    await act(async () => {
      press('They match');
      await Promise.resolve();
    });

    expect(screen.getByRole('button', { name: 'They match' })).toBeVisible();
  });

  it('moves into the window when it opens', () => {
    showVerification(sessionFor(ACCOUNT_KEY));

    expect(screen.getByRole('region', { name: 'Device verification' })).toHaveFocus();
  });

  it('comes back to the window when the phase changes and its button is gone', () => {
    const entry = showVerification(sessionFor(ACCOUNT_KEY));
    screen.getByRole('button', { name: 'Accept' }).focus();

    act(() => {
      moveSession(entry, sessionFor(ACCOUNT_KEY, { phase: 'ready' }));
    });

    expect(screen.getByRole('region', { name: 'Device verification' })).toHaveFocus();
  });

  it('offers real buttons, which Tab reaches in turn', () => {
    showVerification(sessionFor(ACCOUNT_KEY));

    for (const button of screen.getAllByRole('button')) {
      expect(button.tagName).toBe('BUTTON');
      expect(button).toBeEnabled();
    }
  });
});
