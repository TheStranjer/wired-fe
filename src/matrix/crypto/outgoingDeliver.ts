/**
 * Sending one request of an account's Olm machine and telling the machine the
 * answer (WFE-369, WFE-391): the step {@link processOutgoing} repeats for every
 * queued request, and the one a caller takes when a machine call hands a
 * request back (a key claim, a room-key share) that must be through before the
 * caller goes on.
 */
import { type Sent, sendRequest } from './outgoingSenders';
import { type ApiError, describeApiError } from '../../api/errors';
import type { MatrixSession } from '../../api/matrix/request';
import type { OlmMachine, OutgoingRequest } from '../../crypto/machine';

/** Why a request or a run did not get through: an API error, or a fault of the machine itself. */
export type OutgoingFailure =
  | ApiError
  | { readonly kind: 'machine'; readonly message: string }
  | { readonly kind: 'unsupported'; readonly message: string };

/** A fault of the machine, as a failure. */
export function fault(error: unknown): OutgoingFailure {
  return { kind: 'machine', message: String(error) };
}

/** What a failure says: the machine's own words, or the description of the API error. */
export function describeFailure(failure: OutgoingFailure): string {
  return failure.kind === 'machine' || failure.kind === 'unsupported'
    ? failure.message
    : describeApiError(failure);
}

/** Tells the machine that {@link request} was answered with {@link body}; the failure when it would not take it. */
async function mark(
  machine: OlmMachine,
  request: OutgoingRequest,
  body: string,
): Promise<OutgoingFailure | null> {
  if (request.id === undefined) {
    return { kind: 'unsupported', message: `request without id, type ${String(request.type)}` };
  }
  try {
    await machine.markRequestAsSent(request.id, request.type, body);
    return null;
  } catch (error: unknown) {
    return fault(error);
  }
}

/** What went wrong with {@link request}, given how sending it ended; null when it went right and was marked. */
async function settle(
  machine: OlmMachine,
  request: OutgoingRequest,
  sent: Sent | null,
): Promise<OutgoingFailure | null> {
  if (sent === null) {
    return { kind: 'unsupported', message: `request type ${String(request.type)}` };
  }
  return sent.ok ? await mark(machine, request, sent.value.body) : sent.error;
}

/**
 * Sends one request the machine handed out and marks it as sent. Resolves to
 * why it did not get through, or null. Never rejects for an API failure.
 */
export async function deliverRequest(
  machine: OlmMachine,
  session: MatrixSession,
  request: OutgoingRequest,
): Promise<OutgoingFailure | null> {
  return await settle(machine, request, await sendRequest(session, request));
}
