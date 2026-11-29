/**
 * Shared scaffolding of the member tracking tests (WFE-390, src/matrix/crypto):
 * member and encryption state events, a `/sync` that carries them into room
 * `!r:x`, and a desk of lain whose app state took those syncs in.
 */
import * as v from 'valibot';

import { matrixSetup } from './matrixSession';
import type { Setup } from './refreshHarness';
import { SyncResponseSchema } from '../api/schemas/matrix/sync';
import type { MatrixRoom } from '../state/matrixSyncRoom';

/** A parsed `/sync` response. */
type Sync = v.InferOutput<typeof SyncResponseSchema>;

/** A member state event of room `!r:x`. */
export function member(userId: string, membership: string): Record<string, unknown> {
  return {
    event_id: `$${userId}-${membership}`,
    type: 'm.room.member',
    sender: userId,
    origin_server_ts: 1,
    state_key: userId,
    content: { membership },
  };
}

/** The `m.room.encryption` event. */
export const ENCRYPTION = {
  event_id: '$enc',
  type: 'm.room.encryption',
  sender: '@bob:x',
  origin_server_ts: 1,
  state_key: '',
  content: { algorithm: 'm.megolm.v1.aes-sha2' },
};

/** A `/sync` that puts {@link events} into the state of room `!r:x`. */
export function sync(...events: Record<string, unknown>[]): Sync {
  return v.parse(SyncResponseSchema, {
    next_batch: 's',
    rooms: { join: { '!r:x': { state: { events } } } },
  });
}

/** Lain with {@link syncs} taken into her app state, and the means to take in more and to read her rooms. */
export type Desk = Setup & {
  readonly apply: (next: Sync) => void;
  readonly rooms: () => ReadonlyMap<string, MatrixRoom>;
};

/** A fresh lain with Matrix whose state took {@link syncs} in. */
export function desk(...syncs: Sync[]): Desk {
  const made = matrixSetup();
  const apply = (next: Sync): void => {
    made.deps.dispatch({ type: 'matrixSynced', accountKey: made.key, response: next });
  };
  syncs.forEach(apply);
  const rooms = (): ReadonlyMap<string, MatrixRoom> =>
    made.deps.getState().matrix.get(made.key)?.rooms ?? new Map<string, MatrixRoom>();
  return { ...made, apply, rooms };
}
