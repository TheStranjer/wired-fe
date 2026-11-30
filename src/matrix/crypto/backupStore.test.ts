/**
 * Tests for the key-backup status store (WFE-397): `off` until set, listeners
 * hear only real changes, can unsubscribe, and a broken one does not stop the others.
 */
import { describe, expect, it, vi } from 'vitest';

import { backupStatus, onBackupChange, setBackupStatus } from './backupStore';

describe(backupStatus, () => {
  it('is off for an account that has none', () => {
    expect(backupStatus('store-none')).toBe('off');
  });

  it('is what was set', () => {
    setBackupStatus('store-set', 'missingKey');

    expect(backupStatus('store-set')).toBe('missingKey');
  });
});

describe(onBackupChange, () => {
  it('tells a listener of each change, but not of a repeat', () => {
    const listener = vi.fn();
    const off = onBackupChange(listener);

    setBackupStatus('store-change', 'enabled');
    setBackupStatus('store-change', 'enabled');
    off();

    expect(listener).toHaveBeenCalledExactlyOnceWith('store-change', 'enabled');
  });

  it('stops calling a listener that unsubscribed', () => {
    const listener = vi.fn();
    onBackupChange(listener)();

    setBackupStatus('store-off', 'error');

    expect(listener).not.toHaveBeenCalled();
  });

  it('goes on to the next listener when one throws', () => {
    const next = vi.fn();
    const offBroken = onBackupChange(() => {
      throw new Error('broken');
    });
    const offNext = onBackupChange(next);

    setBackupStatus('store-throw', 'enabled');
    offBroken();
    offNext();

    expect(next).toHaveBeenCalledExactlyOnceWith('store-throw', 'enabled');
  });
});
