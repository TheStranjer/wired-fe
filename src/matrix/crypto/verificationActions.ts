/**
 * The calls that move a verification session (WFE-393): accept, start the
 * emoji, confirm a match, report a mismatch, cancel. Each asks the machine for
 * the step, reads the session from it again so listeners hear the change, and
 * sends the requests the step handed back and whatever else the machine queued.
 * A session or machine that is gone answers null and does nothing.
 */
import { open, refresh, sendOut } from './verificationFlow';
import { type VerificationSession, sasOf } from './verificationSession';
import { entryOf } from './verificationStore';
import type { OutgoingRequest, VerificationRequest } from '../../crypto/machine';

/** The cancel code of a SAS whose emoji did not match. */
const MISMATCH_CODE = 'm.mismatched_sas';

/** One step of the machine: the requests it hands back. */
type Step = (request: VerificationRequest) => Promise<readonly OutgoingRequest[]>;

/** {@link request} as a list: none when the machine had nothing to send. */
function listOf(request: OutgoingRequest | undefined): readonly OutgoingRequest[] {
  return request === undefined ? [] : [request];
}

/** Runs {@link step} on the request of session {@link id}, then refreshes and sends. */
async function act(id: string, step: Step): Promise<VerificationSession | null> {
  const entry = entryOf(id);
  const found = entry === undefined ? null : await open(entry);
  if (entry === undefined || found === null) {
    return null;
  }
  const outgoing = await step(found.request);
  const session = await refresh(entry);
  await sendOut(entry.accountKey, outgoing);
  return session;
}

/** Accepts the incoming request {@link id}. */
export async function accept(id: string): Promise<VerificationSession | null> {
  return await act(id, async (request) => await Promise.resolve(listOf(request.accept())));
}

/** Starts the emoji comparison of the ready session {@link id}. */
export async function startEmoji(id: string): Promise<VerificationSession | null> {
  return await act(id, async (request) => listOf((await request.startSas())?.[1]));
}

/** Tells the machine that the emoji of session {@link id} match; the other side's answer finishes it. */
export async function confirmMatch(id: string): Promise<VerificationSession | null> {
  return await act(id, async (request) => (await sasOf(request)?.confirm()) ?? []);
}

/** Cancels session {@link id} because the emoji do not match. */
export async function reportMismatch(id: string): Promise<VerificationSession | null> {
  return await act(
    id,
    async (request) => await Promise.resolve(listOf(sasOf(request)?.cancelWithCode(MISMATCH_CODE))),
  );
}

/** Cancels session {@link id}, whatever it is doing. */
export async function cancel(id: string): Promise<VerificationSession | null> {
  return await act(
    id,
    async (request) => await Promise.resolve(listOf(sasOf(request)?.cancel() ?? request.cancel())),
  );
}
