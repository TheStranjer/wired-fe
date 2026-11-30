/**
 * The app's crypto step of the sync loop (WFE-383): {@link cryptoStep} with the
 * sending of the machine's requests (./outgoingTrigger) and a line in the
 * status window the first time each kind of failure happens. When the step of
 * a response is done, the account's cross-signing is set up (WFE-384) and a key
 * backup its machine remembers is picked up again (WFE-397).
 */
import { resumeAccountBackup } from './backupTrigger';
import { ensureCrossSigning } from './crossSigningTrigger';
import { triggerOutgoing } from './outgoingTrigger';
import { type CryptoStep, cryptoStep } from './syncStep';
import { t } from '../../i18n/translate';
import { type RefreshDeps, accountOf, printStatus } from '../../state/refreshSession';

/** The crypto step of the sync loops of {@link deps}' accounts, without the cross-signing setup. */
function syncStep(deps: RefreshDeps): CryptoStep {
  return cryptoStep({
    trigger: async (accountKey) => {
      await triggerOutgoing(deps, accountKey);
    },
    report: (accountKey, failure) => {
      const handle = accountOf(deps, accountKey)?.handle ?? accountKey;
      printStatus(
        deps,
        'warn',
        t('matrix.sync_changes_failed', { handle, section: failure.kind, reason: failure.message }),
      );
    },
  });
}

/**
 * The crypto step of the sync loops of {@link deps}' accounts. Once it is done
 * the account's cross-signing is set up, without the loop waiting for it; that
 * runs once per machine, and only for a machine that is open.
 */
export function syncCryptoStep(deps: RefreshDeps): CryptoStep {
  const step = syncStep(deps);
  return async (accountKey, response) => {
    await step(accountKey, response);
    void ensureCrossSigning(deps, accountKey);
    void resumeAccountBackup(accountKey);
  };
}
