/**
 * How the lists window's buttons act: each runs the `/list` line it means, as
 * the window's account through `/as`, so a click and a typed command are one
 * path (decision 6). A refusal — the server's 422 among them — is kept to be
 * shown where the button is.
 */
import { useState } from 'react';

import { useLineRunner } from '../../views/LineRunnerContext';

/** Running one line and why the last one was refused. */
export type ListLines = {
  /** Runs one `/list` line; resolves to whether it was done. */
  readonly run: (line: string) => Promise<boolean>;
  readonly refusal: string | null;
};

/** The lines of the account with {@link handle}. */
export function useListLines(handle: string): ListLines {
  const runner = useLineRunner();
  const [refusal, setRefusal] = useState<string | null>(null);
  const run = async (line: string): Promise<boolean> => {
    setRefusal(null);
    const outcome = await runner([`/as @${handle} ${line}`]);
    if (!outcome.ok) {
      setRefusal(outcome.message);
    }
    return outcome.ok;
  };
  return { run, refusal };
}
