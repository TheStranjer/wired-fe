/**
 * Passes the verification events of a `/sync` response's room timelines to the
 * account's Olm machine (WFE-393). In-room verification (for another user)
 * runs on room events, which the machine only learns of through
 * `receiveVerificationEvent`. An encrypted event is decrypted first, as the
 * machine wants the event as it would have been sent in the clear. Afterwards
 * the sessions of the users whose events these were are read again, so a
 * request that arrived in a room is announced and a running one moves on.
 */
import { headerOf, isVerificationEvent } from './verificationEvents';
import { syncUser } from './verificationFlow';
import type { SyncResponse } from '../../api/schemas/matrix/sync';
import { type CryptoModule, loadCrypto } from '../../crypto/load';
import type { OlmMachine } from '../../crypto/machine';

/** A timeline event of a joined room. */
type Item = {
  readonly roomId: string;
  readonly type: string;
  readonly raw: Readonly<Record<string, unknown>>;
};

/** Every timeline event of every joined room of {@link response}. */
function itemsOf(response: SyncResponse): readonly Item[] {
  return Object.entries(response.rooms.join).flatMap(([roomId, room]) =>
    room.timeline.events.map(({ type, raw }) => ({ roomId, type, raw })),
  );
}

/** The decrypted JSON of an encrypted {@link item}; null when the machine cannot decrypt it. */
async function decrypted(
  machine: OlmMachine,
  crypto: CryptoModule,
  item: Item,
): Promise<string | null> {
  try {
    const event = await machine.decryptRoomEvent(
      JSON.stringify(item.raw),
      new crypto.RoomId(item.roomId),
      // The sender of a verification event is not trusted yet.
      new crypto.DecryptionSettings(crypto.TrustRequirement.Untrusted),
    );
    return event.event;
  } catch {
    return null;
  }
}

/** The event of {@link item} as it was sent in the clear, as JSON text; null when it cannot be had. */
async function plain(
  machine: OlmMachine,
  crypto: CryptoModule,
  item: Item,
): Promise<string | null> {
  return item.type === 'm.room.encrypted'
    ? await decrypted(machine, crypto, item)
    : JSON.stringify(item.raw);
}

/** Gives {@link item} to the machine if it is part of a verification; the sender, or null when it was not or the machine refused it. */
async function feedOne(
  machine: OlmMachine,
  crypto: CryptoModule,
  item: Item,
): Promise<string | null> {
  const json = await plain(machine, crypto, item);
  const header = json === null ? null : headerOf(json);
  if (json === null || header === null || !isVerificationEvent(header)) {
    return null;
  }
  try {
    await machine.receiveVerificationEvent(json, new crypto.RoomId(item.roomId));
    return header.sender;
  } catch {
    return null;
  }
}

/** Feeds {@link items} in order, as events of one room must arrive; the senders of those taken. */
async function feedAll(
  machine: OlmMachine,
  crypto: CryptoModule,
  items: readonly Item[],
): Promise<readonly string[]> {
  const senders: string[] = [];
  for (const item of items) {
    const sender = await feedOne(machine, crypto, item);
    if (sender !== null) {
      senders.push(sender);
    }
  }
  return senders;
}

/**
 * Passes the verification events of {@link response}'s room timelines to
 * {@link machine} and refreshes the sessions they concern. True when the
 * machine took any, which means it may have queued requests. Never rejects: a
 * failure here must not stop sync.
 */
export async function feedRoomVerification(
  machine: OlmMachine,
  accountKey: string,
  response: SyncResponse,
): Promise<boolean> {
  const items = itemsOf(response);
  if (items.length === 0) {
    return false;
  }
  try {
    const senders = [...new Set(await feedAll(machine, await loadCrypto(), items))];
    await Promise.all(
      senders.map(async (sender) => {
        await syncUser(accountKey, machine, sender);
      }),
    );
    return senders.length > 0;
  } catch {
    return false;
  }
}
