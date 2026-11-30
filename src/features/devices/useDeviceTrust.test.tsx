/**
 * Tests for the machine-trust hook (WFE-402): the answer of a read that was
 * superseded or abandoned is dropped, and the trust is read again when the
 * account's cross-signing state changes.
 */
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useDeviceTrust } from './useDeviceTrust';
import { setCrossSigningState } from '../../matrix/crypto/crossSigningStore';
import { deviceTrust } from '../../matrix/crypto/deviceTrust';

vi.mock(import('../../matrix/crypto/deviceTrust'), () => ({ deviceTrust: vi.fn() }));

describe(useDeviceTrust, () => {
  it('drops the answer of a read that was abandoned with the window', async () => {
    let answer: () => void = () => undefined;
    const pending = new Promise<ReadonlyMap<string, boolean>>((resolve) => {
      answer = () => {
        resolve(new Map([['A', true]]));
      };
    });
    vi.mocked(deviceTrust).mockReturnValue(pending);
    const { result, unmount } = renderHook(() => useDeviceTrust('trust-1', '@me:x', null));

    unmount();
    await act(async () => {
      answer();
      await pending;
    });

    expect(result.current).toBeNull();
  });

  it('reads again when the cross-signing state of the account changes', async () => {
    vi.mocked(deviceTrust).mockReset();
    vi.mocked(deviceTrust)
      .mockResolvedValueOnce(new Map([['A', false]]))
      .mockResolvedValueOnce(new Map([['A', true]]));
    const { result } = renderHook(() => useDeviceTrust('trust-2', '@me:x', null));
    await waitFor(() => {
      expect(result.current?.get('A')).toBe(false);
    });

    act(() => {
      setCrossSigningState('trust-2', 'ready');
    });

    await waitFor(() => {
      expect(result.current?.get('A')).toBe(true);
    });
  });
});
