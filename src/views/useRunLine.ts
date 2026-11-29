/**
 * Running a command line from a click (decision 6, WFE-379): a button in a
 * window does what typing the line would, through the line runner the app
 * lends (./LineRunnerContext), and what the command refuses is kept to be
 * shown. A line that goes through clears the last refusal.
 */

import { useState } from 'react';

import { useLineRunner } from './LineRunnerContext';

/** What {@link useRunLine} gives: the line runner and the last refusal. */
type RunLine = {
  /** Runs {@link lines} in order, as command lines typed at the prompt would run, stopping at the first refusal. */
  readonly run: (...lines: readonly string[]) => void;
  /** What the last line was refused with, or null when it went through or none ran. */
  readonly refusal: string | null;
};

/** The runner of single command lines and the message of the last refusal. */
export function useRunLine(): RunLine {
  const runner = useLineRunner();
  const [refusal, setRefusal] = useState<string | null>(null);
  const run = (...lines: readonly string[]): void => {
    void runner(lines).then((outcome) => {
      setRefusal(outcome.ok ? null : outcome.message);
    });
  };
  return { run, refusal };
}
