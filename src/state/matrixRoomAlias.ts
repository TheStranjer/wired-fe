/**
 * The aliases of a Matrix room (`m.room.canonical_alias`: the canonical alias
 * and `alt_aliases`) and the lookup of a joined room by alias or id
 * (WFE-372), for `/join`, `/part` and the completion of both.
 */

import type { AppState } from './appState';
import { type MatrixRoomState, stateContent, stringField } from './matrixRoom';
import type { MatrixRoom } from './matrixSyncRoom';

/** Every alias the room announces, the canonical one first; none when it has none. */
export function roomAliases(room: MatrixRoomState): readonly string[] {
  const content = stateContent(room, 'm.room.canonical_alias');
  const alt: unknown = content?.['alt_aliases'];
  const extra: unknown[] = Array.isArray(alt) ? alt : [];
  const aliases: unknown[] = [stringField(content, 'alias'), ...extra];
  return aliases.filter((alias): alias is string => typeof alias === 'string' && alias !== '');
}

/** Every alias of every room {@link accountKey} has joined. */
export function joinedAliases(state: AppState, accountKey: string | null): readonly string[] {
  const rooms = [...(state.matrix.get(accountKey ?? '')?.rooms.values() ?? [])];
  return rooms.flatMap((room) => roomAliases(room.state));
}

/**
 * The room {@link accountKey} has joined that {@link target} names: a room id
 * is looked up directly, an alias among the aliases the rooms announce; null
 * when the account is not in it.
 */
export function joinedRoom(
  state: AppState,
  accountKey: string | null,
  target: string,
): MatrixRoom | null {
  const rooms = [...(state.matrix.get(accountKey ?? '')?.rooms.values() ?? [])];
  const isId = target.startsWith('!');
  const found = rooms.find((room) =>
    isId ? room.state.roomId === target : roomAliases(room.state).includes(target),
  );
  return found ?? null;
}
