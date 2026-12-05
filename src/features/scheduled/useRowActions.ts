/**
 * What a scheduled row's buttons run (decisions 6 and 24): the same
 * `/scheduled` lines a reader types, through `/as` so they act as the window's
 * account wherever the focus is. The refusal of the last one is kept to show.
 */

import { useState } from 'react';

import { useLineRunner } from '../../views/LineRunnerContext';

/** The row's last refusal and its two changes. */
type RowActions = {
  readonly error: string | null;
  /** Move the post to the time field's value; resolves to whether it went through. */
  readonly move: (value: string) => Promise<boolean>;
  readonly cancel: () => Promise<boolean>;
};

/** The actions of row {@link number} of the account {@link handle}. */
export function useRowActions(handle: string, number: number): RowActions {
  const runner = useLineRunner();
  const [error, setError] = useState<string | null>(null);
  const run = async (words: string): Promise<boolean> => {
    const outcome = await runner([`/as ${handle} /scheduled ${words}`]);
    setError(outcome.ok ? null : outcome.message);
    return outcome.ok;
  };
  return {
    error,
    move: async (value) => await run(`move ${String(number)} ${value}`),
    cancel: async () => await run(`cancel ${String(number)}`),
  };
}
