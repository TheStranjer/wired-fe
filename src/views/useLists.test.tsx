/**
 * Tests for the hook that reads an account's lists: it reads only when wanted
 * and signed in, and a read that is left behind reports nothing.
 */
import { renderHook, waitFor } from '@testing-library/react';
import type { JSX, ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

import { useLists } from './useLists';
import { anonKey } from '../state/anonAccount';
import { AppStateProvider } from '../state/StateContext';
import { keyOf } from '../test/accountWindows';
import { listContext } from '../test/listCommands';
import { KEPT_LISTS, serveLists } from '../test/listServer';

/** The session of lain and bob around the hook. */
function Session({ children }: { readonly children: ReactNode }): JSX.Element {
  return <AppStateProvider initial={listContext().state}>{children}</AppStateProvider>;
}

describe(useLists, () => {
  it('reads nothing unwanted, with no account or signed out', () => {
    // No handler is registered: asking would fail this test.
    const unwanted = renderHook(() => useLists(keyOf(1), false), { wrapper: Session });
    const nobody = renderHook(() => useLists(null, true), { wrapper: Session });
    const anon = renderHook(() => useLists(anonKey('https://wired.example'), true), {
      wrapper: Session,
    });

    expect(unwanted.result.current).toStrictEqual({ lists: null, error: null });
    expect(nobody.result.current).toStrictEqual({ lists: null, error: null });
    expect(anon.result.current).toStrictEqual({ lists: null, error: null });
  });

  it('reports nothing for a read left behind, and reads again when wanted again', async () => {
    serveLists();
    const hook = renderHook(({ wanted }) => useLists(keyOf(1), wanted), {
      wrapper: Session,
      initialProps: { wanted: true },
    });

    hook.rerender({ wanted: false });
    hook.rerender({ wanted: true });

    await waitFor(() => {
      expect(hook.result.current.lists).toStrictEqual(KEPT_LISTS);
    });

    expect(hook.result.current.error).toBeNull();
  });
});
