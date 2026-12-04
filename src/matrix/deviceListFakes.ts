/**
 * The device lists of the fake Olm machine of ./encryptedFakes (WFE-424):
 * tracking a user whose devices are unknown queues a `keys/query`, and the
 * devices are known once that query is marked sent.
 */

/** How the device lists behave; by default every user is known. */
export type DeviceBehaviour = {
  /** Users whose devices are known only once a `keys/query` for them is marked sent. */
  readonly unqueried?: readonly string[];
  /** Awaited by the first `outgoingRequests`, after it has taken what is queued. */
  readonly holdFirstRun?: () => Promise<void>;
};

/** A library id as the fake library makes it. */
type Id = { readonly value: string };

/** Where the tracked users and the known ones are recorded. */
type DeviceRecord = { readonly tracked: string[][]; readonly known: string[][] };

/** The calls of the machine that keep its device lists, and a note of who it knows. */
type DeviceLists = {
  /** Records which of the users have known devices now. */
  readonly note: (users: readonly string[]) => void;
  readonly updateTrackedUsers: (users: Id[]) => Promise<void>;
  readonly outgoingRequests: () => Promise<{ id: string; type: number; body: string }[]>;
  readonly markRequestAsSent: (id: string) => Promise<void>;
};

/** The device lists of a fake machine: tracking an unknown user queues a `keys/query`. */
export function deviceLists(
  log: string[],
  behaviour: DeviceBehaviour,
  seen: DeviceRecord,
): DeviceLists {
  const unknown = new Set(behaviour.unqueried);
  const queried = new Set<string>();
  let runs = 0;
  return {
    /** Notes which of {@link users} have known devices now. */
    note: (users: readonly string[]): void => {
      seen.known.push(users.filter((id) => !unknown.has(id)));
    },
    updateTrackedUsers: async (users: Id[]) => {
      await Promise.resolve();
      log.push('track');
      seen.tracked.push(users.map((user) => user.value));
      users.filter((user) => unknown.has(user.value)).forEach((user) => queried.add(user.value));
    },
    outgoingRequests: async () => {
      const queued = queried.size === 0 ? [] : [{ id: 'query-1', type: 1, body: '{}' }];
      runs += 1;
      if (runs === 1) {
        await behaviour.holdFirstRun?.();
      }
      return queued;
    },
    markRequestAsSent: async (id: string) => {
      await Promise.resolve();
      log.push(`mark ${id}`);
      if (id === 'query-1') {
        queried.forEach((user) => unknown.delete(user));
        queried.clear();
      }
    },
  };
}
