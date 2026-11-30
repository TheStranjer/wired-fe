/**
 * Tests for who hears of a recovery unlock (WFE-396, WFE-398): listeners are
 * called, one that throws does not stop the next, stopping works, and an
 * unlock can be taken once.
 */
import { describe, expect, it, vi } from 'vitest';

import { notifyUnlocked, onRecoveryUnlocked, takeUnlocked } from './recoveryUnlocked';

describe(onRecoveryUnlocked, () => {
  it('calls the listeners of the account, skipping one that throws', () => {
    const heard = vi.fn();
    onRecoveryUnlocked('unlocked-1', () => {
      throw new Error('broken');
    });
    const stop = onRecoveryUnlocked('unlocked-1', heard);

    notifyUnlocked('unlocked-1');
    stop();
    notifyUnlocked('unlocked-1');

    expect(heard).toHaveBeenCalledExactlyOnceWith();
  });
});

describe(takeUnlocked, () => {
  it('is true once after an unlock, then false', () => {
    notifyUnlocked('unlocked-2');

    expect([takeUnlocked('unlocked-2'), takeUnlocked('unlocked-2')]).toStrictEqual([true, false]);
  });

  it('is false for an account never unlocked', () => {
    expect(takeUnlocked('unlocked-3')).toBe(false);
  });
});
