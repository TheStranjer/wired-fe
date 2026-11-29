/**
 * Keeps verification sessions in step with the account's Olm machine (WFE-393):
 * {@link track} takes a request the machine knows into the store, {@link refresh}
 * reads it again after anything happened, {@link syncUser} finds what a user's
 * events changed, and a timeout cancels a session that ran out of time. The
 * machine is the source of truth; every function here reads it afresh, so a
 * session never outlives what the machine says.
 */
import { machineFor } from './machineOwner';
import {
  type VerificationSession,
  isTerminal,
  phaseOf,
  sasOf,
  snapshot,
} from './verificationSession';
import {
  type Entry,
  addEntry,
  announceChange,
  announceIncoming,
  entryOf,
  hostOf,
  idOf,
  patchEntry,
} from './verificationStore';
import { newTimers, stopTimers, updateTimers } from './verificationTimers';
import { loadCrypto } from '../../crypto/load';
import type { OlmMachine, OutgoingRequest, VerificationRequest } from '../../crypto/machine';

/** The cancel code of a session that ran out of time. */
const TIMEOUT_CODE = 'm.timeout';

/** The account's machine when it is open (or opening and then opens); null otherwise. */
export async function machineOf(accountKey: string): Promise<OlmMachine | null> {
  const opening = machineFor(accountKey);
  return (await opening?.catch(() => null)) ?? null;
}

/** Sends {@link requests} and what else the account's machine queued; nothing before the module is started. */
export async function sendOut(
  accountKey: string,
  requests: readonly OutgoingRequest[],
): Promise<void> {
  await hostOf()?.send(accountKey, requests);
}

/** A machine and one of its requests. */
type Found = { readonly machine: OlmMachine; readonly request: VerificationRequest };

/** The machine and the request of {@link entry}; null when the machine is not open or forgot the request. */
export async function open(entry: Entry): Promise<Found | null> {
  const machine = await machineOf(entry.accountKey);
  if (machine === null) {
    return null;
  }
  const crypto = await loadCrypto();
  const user = new crypto.UserId(entry.session.otherUser);
  const request = machine.getVerificationRequest(user, entry.flowId);
  return request === undefined ? null : { machine, request };
}

/** Puts the timers of {@link entry} in line with {@link request}. */
function watch(entry: Entry, request: VerificationRequest): void {
  updateTimers(entry.timers, entry.session.phase, {
    remainingMs: request.timeRemainingMillis(),
    expire: () => {
      void expire(entry).catch(() => undefined);
    },
  });
}

/** Accepts a SAS the other side started, once; the machine ignores a second accept. */
async function acceptStart(entry: Entry, request: VerificationRequest): Promise<void> {
  const sas = sasOf(request);
  const accepted = sas !== undefined && !sas.weStarted() ? sas.accept() : undefined;
  if (accepted !== undefined) {
    await sendOut(entry.accountKey, [accepted]);
  }
}

/** Reads {@link entry}'s request again; listeners hear of a change. Resolves the session as it is now. */
export async function refresh(entry: Entry): Promise<VerificationSession> {
  const found = await open(entry);
  if (found === null) {
    return entry.session;
  }
  const next = snapshot(found.request, {
    id: entry.session.id,
    direction: entry.direction,
    reason: entry.reason,
  });
  const changed = JSON.stringify(next) !== JSON.stringify(entry.session);
  patchEntry(entry, { session: next });
  watch(entry, found.request);
  if (changed) {
    announceChange(entry);
  }
  if (next.phase === 'started') {
    await acceptStart(entry, found.request);
  }
  return next;
}

/** Cancels the session whose time ran out. */
async function expire(entry: Entry): Promise<void> {
  patchEntry(entry, { reason: TIMEOUT_CODE });
  const found = await open(entry);
  if (found === null) {
    stopTimers(entry.timers);
    const session: VerificationSession = {
      ...entry.session,
      phase: 'cancelled',
      cancelReason: TIMEOUT_CODE,
    };
    patchEntry(entry, { session });
    announceChange(entry);
    return;
  }
  const cancel = found.request.cancel();
  await refresh(entry);
  await sendOut(entry.accountKey, cancel === undefined ? [] : [cancel]);
}

/** Takes {@link request} of {@link accountKey} into the store, or refreshes the session already there. */
export async function track(
  accountKey: string,
  request: VerificationRequest,
  direction: Entry['direction'],
): Promise<Entry> {
  const id = idOf(accountKey, request.flowId);
  const known = entryOf(id);
  if (known !== undefined) {
    await refresh(known);
    return known;
  }
  const session = snapshot(request, { id, direction, reason: null });
  const entry: Entry = {
    accountKey,
    flowId: request.flowId,
    direction,
    session,
    reason: null,
    timers: newTimers(),
  };
  addEntry(entry);
  watch(entry, request);
  announceChange(entry);
  return entry;
}

/** Follows a request that arrived from the other side and is not over; tells the incoming listeners. */
async function adopt(accountKey: string, request: VerificationRequest): Promise<void> {
  if (request.weStarted() || isTerminal(phaseOf(request))) {
    return;
  }
  announceIncoming(await track(accountKey, request, 'incoming'));
}

/** Reads every request of {@link userId} from {@link machine}: followed ones are refreshed, new incoming ones announced. */
export async function syncUser(
  accountKey: string,
  machine: OlmMachine,
  userId: string,
): Promise<void> {
  const crypto = await loadCrypto();
  const requests = machine.getVerificationRequests(new crypto.UserId(userId));
  await Promise.all(
    requests.map(async (request) => {
      const known = entryOf(idOf(accountKey, request.flowId));
      await (known === undefined ? adopt(accountKey, request) : refresh(known));
    }),
  );
}
