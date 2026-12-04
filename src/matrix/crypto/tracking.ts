/**
 * Which users an account's Olm machine tracks (WFE-390, decision 20; spec
 * "Tracking the device list for a user"). The machine fetches and refreshes
 * device keys only for tracked users, so every joined and invited member of
 * every encrypted room the account is in is handed to `updateTrackedUsers`,
 * once: a set per machine remembers who was handed over, so a sync that
 * changes nothing makes no call. After a call the machine's queued key
 * queries are sent. {@link trackMembers} runs after the app state took a
 * sync in (a room that just turned encrypted, or a member who just joined,
 * shows up there); {@link ensureFullMembers} loads the whole roster of a room
 * whose list is partial (lazy loading) before anything is encrypted for it.
 * {@link handOverUsers} also serves the sharing of a room key (WFE-424).
 */
import { machineFor } from './machineOwner';
import { triggerOutgoing } from './outgoingTrigger';
import { describeApiError } from '../../api/errors';
import { getRoomMembers } from '../../api/matrix/members';
import { type CryptoModule, loadCrypto } from '../../crypto/load';
import type { OlmMachine } from '../../crypto/machine';
import { t } from '../../i18n/translate';
import { invited, joined, markComplete } from '../../state/matrixMembers';
import { isEncrypted } from '../../state/matrixRoomInfo';
import type { MatrixRoom } from '../../state/matrixSyncRoom';
import { type RefreshDeps, accountOf, printStatus } from '../../state/refreshSession';
import { matrixSessionFor } from '../session';

/** A user id as the library wants it. */
type LibraryId = InstanceType<CryptoModule['UserId']>;

/** The users already handed to each machine; a machine that is dropped takes its set with it. */
const TRACKED = new WeakMap<OlmMachine, Set<string>>();

/** The machines whose tracking failure was already said in the status window. */
const REPORTED = new WeakSet<OlmMachine>();

/** The full-list fetches in flight, by account and room: concurrent callers share one. */
const FETCHING = new Map<string, Promise<boolean>>();

/** The set of users {@link machine} was handed, made on first use. */
function trackedBy(machine: OlmMachine): Set<string> {
  const known = TRACKED.get(machine) ?? new Set<string>();
  TRACKED.set(machine, known);
  return known;
}

/** The account's machine once it is open; null when there is none or it does not open. */
async function openMachine(accountKey: string): Promise<OlmMachine | null> {
  return (await machineFor(accountKey)?.catch(() => null)) ?? null;
}

/** The joined and invited members of every encrypted room of {@link rooms}. */
function encryptedMembers(rooms: ReadonlyMap<string, MatrixRoom>): ReadonlySet<string> {
  const ids = new Set<string>();
  for (const room of rooms.values()) {
    if (isEncrypted(room.state)) {
      [...joined(room.members), ...invited(room.members)].forEach((id) => ids.add(id));
    }
  }
  return ids;
}

/** A machine and the account it belongs to. */
type Owner = { readonly accountKey: string; readonly machine: OlmMachine };

/** Says once per machine that tracking failed. */
function complain(deps: RefreshDeps, who: Owner, error: unknown): void {
  const { accountKey, machine } = who;
  if (REPORTED.has(machine)) {
    return;
  }
  REPORTED.add(machine);
  const handle = accountOf(deps, accountKey)?.handle ?? accountKey;
  printStatus(deps, 'warn', t('matrix.track_failed', { handle, reason: String(error) }));
}

/** The library's user ids of {@link ids}; a malformed id is left out, as no device list can belong to it. */
async function libraryIds(ids: readonly string[]): Promise<LibraryId[]> {
  const { UserId } = await loadCrypto();
  return ids.flatMap((id) => {
    try {
      return [new UserId(id)];
    } catch {
      return [];
    }
  });
}

/**
 * Hands {@link users} to `updateTrackedUsers` and marks them handed, so a sync
 * does not hand them over again. A failure takes the new marks back and rejects.
 */
export async function handOverUsers(machine: OlmMachine, users: readonly string[]): Promise<void> {
  const known = trackedBy(machine);
  const fresh = users.filter((id) => !known.has(id));
  fresh.forEach((id) => known.add(id));
  try {
    await machine.updateTrackedUsers(await libraryIds(users));
  } catch (error: unknown) {
    fresh.forEach((id) => known.delete(id));
    throw error;
  }
}

/**
 * Hands the users of {@link userIds} that the account's machine was not handed
 * yet to `updateTrackedUsers`, then sends the key queries it queued. Nothing
 * happens without an open machine or without a new user. A failure is said
 * once and leaves the users unhanded, so the next call tries them again.
 */
async function trackUsers(
  deps: RefreshDeps,
  accountKey: string,
  userIds: Iterable<string>,
): Promise<void> {
  const machine = await openMachine(accountKey);
  if (machine === null) {
    return;
  }
  const known = trackedBy(machine);
  const fresh = [...new Set(userIds)].filter((id) => !known.has(id));
  if (fresh.length === 0) {
    return;
  }
  try {
    await handOverUsers(machine, fresh);
  } catch (error: unknown) {
    complain(deps, { accountKey, machine }, error);
    return;
  }
  await triggerOutgoing(deps, accountKey);
}

/**
 * Tracks the members of the encrypted rooms among {@link rooms}, the joined
 * rooms of the account as the app state holds them after a sync.
 */
export async function trackMembers(
  deps: RefreshDeps,
  accountKey: string,
  rooms: ReadonlyMap<string, MatrixRoom>,
): Promise<void> {
  await trackUsers(deps, accountKey, encryptedMembers(rooms));
}

/** Fetches the full member list of the room, puts it in the app state and tracks its members; false when it did not come. */
async function fetchFull(
  deps: RefreshDeps,
  accountKey: string,
  room: MatrixRoom,
): Promise<boolean> {
  const session = matrixSessionFor(deps, accountKey);
  if (session === null) {
    return false;
  }
  const result = await getRoomMembers(session, { roomId: room.state.roomId });
  if (!result.ok) {
    printStatus(deps, 'warn', describeApiError(result.error));
    return false;
  }
  deps.dispatch({
    type: 'matrixMembers',
    accountKey,
    roomId: room.state.roomId,
    events: result.value,
  });
  const full = markComplete(room.members, result.value);
  await trackUsers(deps, accountKey, [...joined(full), ...invited(full)]);
  return true;
}

/**
 * Makes sure the room's member list is the full one before something is
 * encrypted for it: nothing is fetched when the list is complete, one fetch is
 * shared by callers that ask while it runs. Resolves true when the list is
 * complete (its members tracked), false when the room is unknown or the list
 * could not be had.
 */
export async function ensureFullMembers(
  accountKey: string,
  roomId: string,
  deps: RefreshDeps,
): Promise<boolean> {
  const room = deps.getState().matrix.get(accountKey)?.rooms.get(roomId);
  if (room === undefined) {
    return false;
  }
  if (room.members.complete) {
    return true;
  }
  const key = `${accountKey}\n${roomId}`;
  const running = FETCHING.get(key) ?? fetchFull(deps, accountKey, room);
  FETCHING.set(key, running);
  try {
    return await running;
  } finally {
    FETCHING.delete(key);
  }
}
