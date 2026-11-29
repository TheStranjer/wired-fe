/**
 * What the UI sees of an interactive verification (WFE-393): a plain
 * {@link VerificationSession} read off the machine's `VerificationRequest` and
 * its `Sas`. Nothing here keeps state; the same request always gives the same
 * session. The request's phase numbers are the values of the library's
 * `VerificationRequestPhase` enum, which is not imported as a value so the wasm
 * stays out of the main bundle.
 */
import type { Sas, VerificationRequest } from '../../crypto/machine';

/** Where a verification is: the request, the emoji, our answer, the end. */
export type VerificationPhase =
  'requested' | 'ready' | 'started' | 'showingEmoji' | 'confirmed' | 'done' | 'cancelled';

/** One emoji of the short authentication string and its name. */
type VerificationEmoji = {
  readonly symbol: string;
  readonly description: string;
};

/** One verification of one account, as the UI shows it. */
export type VerificationSession = {
  /** Names the session for the actions; unique across accounts. */
  readonly id: string;
  /** The user being verified (the account's own user for a device). */
  readonly otherUser: string;
  /** The other device, once known. */
  readonly otherDevice?: string;
  /** Whether the other side or we sent the request. */
  readonly direction: 'incoming' | 'outgoing';
  readonly phase: VerificationPhase;
  /** The seven emoji to compare; present while they are showing and once we confirmed. */
  readonly emoji?: readonly VerificationEmoji[];
  /** The cancel code (`m.user`, `m.timeout`, `m.mismatched_sas`...), once cancelled. */
  readonly cancelReason?: string;
};

/** What a snapshot adds to what the machine knows. */
type SnapshotContext = {
  readonly id: string;
  readonly direction: VerificationSession['direction'];
  /** A cancel code we decided on ourselves, which the machine does not know. */
  readonly reason: string | null;
};

/** `VerificationRequestPhase` values that map to one phase by themselves; Transitioned (3) depends on the Sas. */
const REQUEST_PHASES: Readonly<Record<number, VerificationPhase | undefined>> = {
  0: 'requested',
  1: 'requested',
  2: 'ready',
  4: 'done',
  5: 'cancelled',
};

/** Whether {@link phase} is an end: nothing more happens to the session. */
export function isTerminal(phase: VerificationPhase): boolean {
  return phase === 'done' || phase === 'cancelled';
}

/** The emoji Sas of {@link request}, once it moved on to one; a QR verification is not one. */
export function sasOf(request: VerificationRequest): Sas | undefined {
  const verification = request.getVerification();
  return verification !== undefined && 'emoji' in verification ? verification : undefined;
}

/** The phase of a request that moved on to a Sas, or has no Sas yet. */
function sasPhase(sas: Sas | undefined): VerificationPhase {
  if (sas === undefined) {
    return 'started';
  }
  if (sas.isCancelled()) {
    return 'cancelled';
  }
  if (sas.isDone()) {
    return 'done';
  }
  if (sas.haveWeConfirmed()) {
    return 'confirmed';
  }
  return sas.canBePresented() ? 'showingEmoji' : 'started';
}

/** The phase of {@link request}. */
export function phaseOf(request: VerificationRequest): VerificationPhase {
  return REQUEST_PHASES[request.phase()] ?? sasPhase(sasOf(request));
}

/** The cancel code of a cancelled request or of its Sas. */
function cancelCodeOf(request: VerificationRequest): string | undefined {
  return (request.cancelInfo ?? sasOf(request)?.cancelInfo())?.cancelCode();
}

/** The emoji of the request's Sas, as plain objects. */
function emojiOf(request: VerificationRequest): readonly VerificationEmoji[] | undefined {
  return sasOf(request)
    ?.emoji()
    ?.map(({ symbol, description }) => ({ symbol, description }));
}

/** The session {@link request} amounts to right now. */
export function snapshot(
  request: VerificationRequest,
  context: SnapshotContext,
): VerificationSession {
  const phase = phaseOf(request);
  const device = request.otherDeviceId?.toString();
  const shown = phase === 'showingEmoji' || phase === 'confirmed';
  const emoji = shown ? emojiOf(request) : undefined;
  const reason = phase === 'cancelled' ? (context.reason ?? cancelCodeOf(request)) : undefined;
  return {
    id: context.id,
    otherUser: request.otherUserId.toString(),
    ...(device === undefined ? {} : { otherDevice: device }),
    direction: context.direction,
    phase,
    ...(emoji === undefined ? {} : { emoji }),
    ...(reason === undefined ? {} : { cancelReason: reason }),
  };
}
