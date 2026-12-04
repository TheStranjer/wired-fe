/**
 * Encrypting a message for a room (WFE-391, decision 20; spec "Sending an
 * encrypted message event"). {@link encryptForRoom} makes sure the room's full
 * member list is known, collects who must get the room key (the joined members,
 * and the invited ones unless the room's history is for joined members only),
 * hands them to the machine to track and waits until its queued requests, the
 * key queries among them, are through (WFE-424), claims one-time keys for
 * devices the machine has no Olm session with, shares the room key by to-device
 * message, and encrypts the content. Every request the machine hands out is
 * sent, and waited for, before the next step; a failed key query is reported in
 * the status window, and the key goes to the devices already known. Steps of
 * one room never interleave: they run one message at a time. The machine's own
 * Megolm rotation (`rotation_period_ms`, `rotation_period_msgs`) is given its
 * settings from the room's `m.room.encryption` event.
 */
import { withClearRelation } from './clearRelation';
import { machineFor, machineStateFor } from './machineOwner';
import { processOutgoing } from './outgoing';
import { deliverRequest, describeFailure } from './outgoingDeliver';
import { statusReporter } from './outgoingTrigger';
import { type Settings, recipients, settingsFor, userIds } from './roomKeySettings';
import { ensureFullMembers, handOverUsers } from './tracking';
import type { MatrixSession } from '../../api/matrix/request';
import { type CryptoModule, loadCrypto } from '../../crypto/load';
import type { OlmMachine, OutgoingRequest } from '../../crypto/machine';
import { t } from '../../i18n/translate';
import { runExclusive } from '../../lib/exclusive';
import { type Err, type Result, err, ok } from '../../lib/result';
import type { MatrixRoom } from '../../state/matrixSyncRoom';
import { type RefreshDeps, accountOf } from '../../state/refreshSession';
import { capabilitiesFor } from '../../state/selectors';

/** The event type an encrypted message goes out as. */
export const ENCRYPTED_TYPE = 'm.room.encrypted';

/** What one encryption needs: the account, the room and the plain content. */
export type EncryptJob = {
  readonly accountKey: string;
  readonly roomId: string;
  readonly content: Readonly<Record<string, unknown>>;
  /** The event type of the plaintext; `m.room.message` when absent. */
  readonly type?: string;
};

/** Sends {@link requests} at once and waits for all; the words of the first failure, or null. */
async function sendAll(
  machine: OlmMachine,
  session: MatrixSession,
  requests: readonly OutgoingRequest[],
): Promise<string | null> {
  const failures = await Promise.all(
    requests.map(async (request) => await deliverRequest(machine, session, request)),
  );
  const first = failures.find((failure) => failure !== null);
  return first === undefined ? null : describeFailure(first);
}

/** The failure that says the message could not be encrypted because of {@link reason}. */
function failed(reason: string): Err<string> {
  return err(t('matrix.send_encrypt_failed', { reason }));
}

/** The pieces of one room's encryption run. */
type Run = {
  readonly lib: CryptoModule;
  readonly machine: OlmMachine;
  readonly job: EncryptJob;
  readonly session: MatrixSession;
  readonly report: ReturnType<typeof statusReporter>;
  readonly room: MatrixRoom;
  readonly settings: Settings;
};

/** Has the machine learn the devices of {@link users}: tracks them, then waits for its requests. */
async function learnDevices(run: Run, users: readonly string[]): Promise<void> {
  await handOverUsers(run.machine, users);
  await processOutgoing(run.machine, run.session, run.report);
}

/** Learns the recipients' devices, claims the keys of those without a session, shares the room key, and encrypts; the content's JSON text, or why not. */
async function claimShareEncrypt(run: Run): Promise<Result<string, string>> {
  const { lib, machine, job, session, room, settings } = run;
  const users = recipients(room);
  await learnDevices(run, users);
  const claim = await machine.getMissingSessions(userIds(lib, users));
  const claimed = claim === null ? null : await sendAll(machine, session, [claim]);
  if (claimed !== null) {
    return failed(claimed);
  }
  const shares = await machine.shareRoomKey(
    new lib.RoomId(job.roomId),
    userIds(lib, users),
    settings,
  );
  const shared = await sendAll(machine, session, shares);
  if (shared !== null) {
    return failed(shared);
  }
  const text = JSON.stringify(job.content);
  const type = job.type ?? 'm.room.message';
  const encrypted = await machine.encryptRoomEvent(new lib.RoomId(job.roomId), type, text);
  return ok(withClearRelation(encrypted, job.content));
}

/** The room with its full member list, or null when that cannot be had. */
async function roomWithMembers(deps: RefreshDeps, job: EncryptJob): Promise<MatrixRoom | null> {
  const full = await ensureFullMembers(job.accountKey, job.roomId, deps);
  const room = deps.getState().matrix.get(job.accountKey)?.rooms.get(job.roomId);
  return full ? (room ?? null) : null;
}

/** One room's steps, start to end. */
async function encryptSteps(
  deps: RefreshDeps,
  who: Pick<Run, 'machine' | 'session' | 'report'>,
  job: EncryptJob,
): Promise<Result<string, string>> {
  const room = await roomWithMembers(deps, job);
  if (room === null) {
    return err(t('matrix.send_members_failed'));
  }
  const lib = await loadCrypto();
  const settings = settingsFor(lib, room);
  return settings.ok
    ? await claimShareEncrypt({ ...who, lib, job, room, settings: settings.value })
    : settings;
}

/** The session of {@link accountKey} with its token as it is now, and the reporter of its failed requests; null when it is not signed in or has no Matrix homeserver. */
function tokenSession(
  deps: RefreshDeps,
  accountKey: string,
): Pick<Run, 'session' | 'report'> | null {
  const account = accountOf(deps, accountKey);
  const baseUrl = capabilitiesFor(deps.getState(), accountKey)?.matrix?.baseUrl ?? null;
  if (account === null || baseUrl === null) {
    return null;
  }
  const session = { baseUrl, token: account.token };
  return { session, report: statusReporter(deps, account.handle) };
}

/** The account's open machine, or why there is none: another tab holds it, or it is not ready. */
async function openMachine(accountKey: string): Promise<Result<OlmMachine, string>> {
  const machine = (await machineFor(accountKey)?.catch(() => null)) ?? null;
  if (machine !== null) {
    return ok(machine);
  }
  const elsewhere = machineStateFor(accountKey) === 'lockedElsewhere';
  return err(t(elsewhere ? 'matrix.crypto_locked' : 'matrix.send_encryption_not_ready'));
}

/**
 * Encrypts {@link job}'s content as an event of its type (`m.room.message` by
 * default) for its room, `m.relates_to` also in the clear: shares the
 * room key first when a device lacks it. Resolves to the JSON text of the
 * `m.room.encrypted` content, or the words of why it could not. One message of
 * a room at a time; never rejects.
 */
export async function encryptForRoom(
  deps: RefreshDeps,
  job: EncryptJob,
): Promise<Result<string, string>> {
  const online = tokenSession(deps, job.accountKey);
  if (online === null) {
    return err(t('state.not_logged_in'));
  }
  const opened = await openMachine(job.accountKey);
  if (!opened.ok) {
    return opened;
  }
  try {
    return await runExclusive(`${job.accountKey}\n${job.roomId}`, async () => {
      return await encryptSteps(deps, { machine: opened.value, ...online }, job);
    });
  } catch (error: unknown) {
    return failed(String(error));
  }
}
