/**
 * The crypto step of the sync loop (WFE-383): before a response is dispatched,
 * the account's Olm machine receives its encryption sections. The machine must
 * be open; one that is still opening, was never started or belongs to another
 * tab is skipped and sync goes on without it, so the loop never waits for a
 * machine to load. Once it has the response, the machine is also given the
 * verification events of its room timelines (WFE-393), and what that queued is sent.
 */
import { machineFor, machineStateFor } from './machineOwner';
import { type ChangesHooks, receiveChanges } from './syncChanges';
import { feedRoomVerification } from './verificationRoom';
import type { SyncResponse } from '../../api/schemas/matrix/sync';

/** What the sync loop runs for each response of an account; it never rejects. */
export type CryptoStep = (accountKey: string, response: SyncResponse) => Promise<void>;

/** What the step is told about the account it runs for. */
export type StepHooks = {
  /** Hears the first failure of each kind of the account. */
  readonly report: (accountKey: string, failure: Parameters<ChangesHooks['report']>[0]) => void;
  /** Sends what the account's machine queued. */
  readonly trigger: (accountKey: string) => Promise<void>;
};

/** The step feeding the machines of {@link hooks}; each call does nothing for an account whose machine is not open. */
export function cryptoStep(hooks: StepHooks): CryptoStep {
  return async (accountKey, response) => {
    const opened = machineStateFor(accountKey) === 'open' ? machineFor(accountKey) : null;
    const machine = (await opened?.catch(() => null)) ?? null;
    if (machine === null) {
      return;
    }
    const trigger = async (): Promise<void> => {
      await hooks.trigger(accountKey);
    };
    await receiveChanges(
      machine,
      { accountKey, response },
      {
        report: (failure) => {
          hooks.report(accountKey, failure);
        },
        trigger,
      },
    );
    if (await feedRoomVerification(machine, accountKey, response)) {
      await trigger();
    }
  };
}
