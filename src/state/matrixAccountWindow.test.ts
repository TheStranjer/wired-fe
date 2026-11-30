/**
 * Tests for the Matrix account screen's window (WFE-356): the transition that
 * opens it and the request its target holds.
 */
import { describe, expect, it } from 'vitest';

import { matrixAccountWindowOpen, parseMatrixAccountTarget } from './matrixAccountWindow';
import { windowId } from '../windows/model';

describe(matrixAccountWindowOpen, () => {
  it('opens a matrixAccount window for the account, its target the request', () => {
    expect(
      matrixAccountWindowOpen('acct', { action: 'org.matrix.profile', deviceId: null }),
    ).toStrictEqual({
      type: 'open',
      ref: { kind: 'matrixAccount', accountKey: 'acct', target: 'action=org.matrix.profile' },
      title: 'matrix account',
    });
  });

  it('puts the device id into the target, escaped', () => {
    const open = matrixAccountWindowOpen('acct', {
      action: 'org.matrix.session_view',
      deviceId: 'A B&c',
    });

    expect(open.ref.target).toBe('action=org.matrix.session_view&device_id=A+B%26c');
  });

  it('gives two devices two windows and one request one', () => {
    const ids = ['A', 'B', 'A'].map((deviceId) =>
      windowId(matrixAccountWindowOpen('acct', { action: 'x', deviceId }).ref),
    );

    expect(new Set(ids).size).toBe(2);
  });
});

describe(parseMatrixAccountTarget, () => {
  it('reads back what the transition wrote', () => {
    const { ref } = matrixAccountWindowOpen('acct', { action: 'a', deviceId: 'A B&c' });

    expect(parseMatrixAccountTarget(ref.target)).toStrictEqual({ action: 'a', deviceId: 'A B&c' });
  });

  it('asks for nothing known without a target', () => {
    expect(parseMatrixAccountTarget(null)).toStrictEqual({ action: '', deviceId: null });
  });
});
