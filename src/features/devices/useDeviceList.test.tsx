/**
 * Tests for the session list hook (WFE-402): the answer of a fetch that was
 * aborted with the window is dropped, and a reload asks again.
 */
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useDeviceList } from './useDeviceList';
import type { ApiError } from '../../api/errors';
import { type MatrixDevice, fetchDevices } from '../../api/matrix/deviceList';
import { type Result, ok } from '../../lib/result';

vi.mock(import('../../api/matrix/deviceList'), () => ({ fetchDevices: vi.fn() }));

const SESSION = { baseUrl: 'https://matrix.example', token: 'tok' };

describe(useDeviceList, () => {
  it('drops the answer of a fetch that was aborted with the window', async () => {
    let answer: () => void = () => undefined;
    const pending = new Promise<Result<readonly MatrixDevice[], ApiError>>((resolve) => {
      answer = () => {
        resolve(ok([]));
      };
    });
    const signals: (AbortSignal | undefined)[] = [];
    vi.mocked(fetchDevices).mockImplementation(async (_session, signal) => {
      signals.push(signal);
      return await pending;
    });
    const { result, unmount } = renderHook(() => useDeviceList(SESSION));

    unmount();
    await act(async () => {
      answer();
      await pending;
    });

    expect(signals[0]?.aborted).toBe(true);
    expect(result.current.load).toStrictEqual({ status: 'loading' });
  });

  it('asks again on reload and shows the new list', async () => {
    const first: MatrixDevice = {
      deviceId: 'A',
      displayName: null,
      lastSeenIp: null,
      lastSeenTs: null,
    };
    const second: MatrixDevice = {
      deviceId: 'B',
      displayName: null,
      lastSeenIp: null,
      lastSeenTs: null,
    };
    vi.mocked(fetchDevices).mockReset();
    vi.mocked(fetchDevices)
      .mockResolvedValueOnce(ok([first]))
      .mockResolvedValueOnce(ok([second]));
    const { result } = renderHook(() => useDeviceList(SESSION));
    await waitFor(() => {
      expect(result.current.load).toStrictEqual({ status: 'ready', devices: [first] });
    });

    act(() => {
      result.current.reload();
    });

    await waitFor(() => {
      expect(result.current.load).toStrictEqual({ status: 'ready', devices: [second] });
    });

    expect(fetchDevices).toHaveBeenCalledTimes(2);
  });
});
