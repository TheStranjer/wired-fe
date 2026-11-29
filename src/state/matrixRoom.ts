/**
 * The state of one Matrix room as a pure value (no I/O): its state events by
 * type and state key, and the `/sync` summary. State arrives in `/sync`
 * `state`, in timeline events that have a `state_key`, and in `invite_state`;
 * {@link applyStateEvents} folds any of them in. The derived getters
 * (`matrixRoomName.ts`, `matrixRoomPower.ts`, `matrixRoomInfo.ts`) read it.
 */

/** A state event as the room keeps it: the fields every getter reads. */
type RoomStateEvent = {
  readonly type: string;
  readonly stateKey: string;
  readonly sender: string;
  readonly content: Readonly<Record<string, unknown>>;
};

/** What a sync event or a stripped invite event offers: a state event has a `state_key`. */
export type StateEventInput = {
  readonly type: string;
  readonly state_key?: string | undefined;
  readonly sender: string;
  readonly content: Readonly<Record<string, unknown>>;
};

/** `RoomSummary`: the heroes that name an unnamed room and its member counts (unknown until sent). */
type MatrixRoomSummary = {
  readonly heroes: readonly string[];
  readonly joinedMemberCount: number | undefined;
  readonly invitedMemberCount: number | undefined;
};

/** One room's state. */
export type MatrixRoomState = {
  readonly roomId: string;
  readonly stateEvents: ReadonlyMap<string, ReadonlyMap<string, RoomStateEvent>>;
  readonly summary: MatrixRoomSummary;
};

/** A room with no state and an empty summary. */
export function createMatrixRoom(roomId: string): MatrixRoomState {
  return {
    roomId,
    stateEvents: new Map(),
    summary: { heroes: [], joinedMemberCount: undefined, invitedMemberCount: undefined },
  };
}

/** A new room with each part of {@link update} that is given replacing the summary's own. */
export function withSummary(
  room: MatrixRoomState,
  update: Partial<MatrixRoomSummary>,
): MatrixRoomState {
  return { ...room, summary: { ...room.summary, ...update } };
}

/**
 * A new room with {@link events} applied in order, a later event replacing an
 * earlier one of the same type and state key. An event with no `state_key` is
 * not state and is skipped. {@link room} itself is never changed.
 */
export function applyStateEvents(
  room: MatrixRoomState,
  events: readonly StateEventInput[],
): MatrixRoomState {
  const byType = new Map(room.stateEvents);
  for (const { type, state_key: stateKey, sender, content } of events) {
    if (stateKey !== undefined) {
      byType.set(
        type,
        new Map(byType.get(type)).set(stateKey, { type, stateKey, sender, content }),
      );
    }
  }
  return { ...room, stateEvents: byType };
}

/** The state event of {@link type} with {@link stateKey} (the empty key by default), when the room has one. */
export function stateEvent(
  room: MatrixRoomState,
  type: string,
  stateKey = '',
): RoomStateEvent | undefined {
  return room.stateEvents.get(type)?.get(stateKey);
}

/** The content of that state event. */
export function stateContent(
  room: MatrixRoomState,
  type: string,
): Readonly<Record<string, unknown>> | undefined {
  return stateEvent(room, type)?.content;
}

/** A string field of an object, only when it is a string. */
export function stringField(
  content: Readonly<Record<string, unknown>> | undefined,
  key: string,
): string | undefined {
  const value = content?.[key];
  return typeof value === 'string' ? value : undefined;
}
