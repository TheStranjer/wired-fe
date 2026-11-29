/**
 * The app's crypto step of the sync loop (WFE-383): {@link cryptoStep} with the
 * sending of the machine's requests (./outgoingTrigger) and a line in the
 * status window the first time each kind of failure happens.
 */
import { triggerOutgoing } from './outgoingTrigger';
import { type CryptoStep, cryptoStep } from './syncStep';
import { t } from '../../i18n/translate';
import { type RefreshDeps, accountOf, printStatus } from '../../state/refreshSession';

/** The crypto step of the sync loops of {@link deps}' accounts. */
export function syncCryptoStep(deps: RefreshDeps): CryptoStep {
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
