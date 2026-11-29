/**
 * A fake Olm machine for the member tracking tests (WFE-390): it records the
 * user ids `updateTrackedUsers` is given, call by call, and is made the open
 * machine of every account (`machineFor` must be mocked by the test).
 */
import { vi } from 'vitest';

import { machineFor } from './machineOwner';
import type { OlmMachine } from '../../crypto/machine';

/** A fake machine, the ids its `updateTrackedUsers` was given call by call, and that function itself. */
export type FakeMachine = {
  readonly machine: OlmMachine;
  readonly calls: string[][];
  readonly update: ReturnType<typeof vi.fn>;
};

/** A machine that records what it is told to track, and that `machineFor` hands out as open. */
export function fakeMachine(): FakeMachine {
  const calls: string[][] = [];
  const update = vi.fn(async (users: { value: string }[]) => {
    calls.push(users.map((user) => user.value));
    await Promise.resolve();
  });
  const machine = { updateTrackedUsers: update } as unknown as OlmMachine;
  vi.mocked(machineFor).mockReturnValue(Promise.resolve(machine));
  return { machine, calls, update };
}
