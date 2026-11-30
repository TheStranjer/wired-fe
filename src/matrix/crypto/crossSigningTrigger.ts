/**
 * The app's side of the cross-signing setup (WFE-384): {@link ensureCrossSigning}
 * runs it for an account whose machine is open, and
 * {@link startCrossSigningLines} says each state change once in the status
 * window. The page the reset of existing keys is approved at is the account page
 * of the account's instance.
 */
import { setupCrossSigning } from './crossSigning';
import { crossSigningLine } from './crossSigningLine';
import { onCrossSigningChange } from './crossSigningStore';
import { machineFor, machineStateFor } from './machineOwner';
import { type RefreshDeps, accountOf, printStatus } from '../../state/refreshSession';
import { matrixSessionFor } from '../session';

/** Where an instance lets its users approve a reset of their cross-signing keys. */
function accountPage(origin: string): string {
  return `${origin}/account`;
}

/**
 * Sets up cross-signing for {@link accountKey}, once per machine. Does nothing
 * while its machine is not open, or when the account has no Matrix session.
 * Meant to be called without waiting: it talks to the server.
 */
export async function ensureCrossSigning(deps: RefreshDeps, accountKey: string): Promise<void> {
  const opened = machineStateFor(accountKey) === 'open' ? machineFor(accountKey) : null;
  const machine = (await opened?.catch(() => null)) ?? null;
  const matrix = matrixSessionFor(deps, accountKey);
  const account = accountOf(deps, accountKey);
  if (machine === null || matrix === null || account === null) {
    return;
  }
  const session = { baseUrl: matrix.baseUrl, token: account.token };
  await setupCrossSigning({ accountKey, userId: matrix.userId, machine, session });
}

/** Says each cross-signing state change of the accounts of {@link deps} in the status window; the returned function stops it. */
export function startCrossSigningLines(deps: RefreshDeps): () => void {
  return onCrossSigningChange((accountKey, state) => {
    const account = accountOf(deps, accountKey);
    const handle = account?.handle ?? accountKey;
    const accountUrl = accountPage(account?.origin ?? '');
    const line = crossSigningLine(state, { handle, accountUrl });
    if (line !== null) {
      printStatus(deps, line.level, line.text);
    }
  });
}
