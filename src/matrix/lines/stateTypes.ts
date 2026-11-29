/**
 * The lines Matrix room state becomes: one muted info line per state event
 * (`* alice joined`), and the summary line a long run of membership lines
 * collapses into. Pure data; nothing here renders (decision 15).
 */
import type { MatrixMembers } from '../../state/matrixMembers';
import type { TimelineEvent } from '../../state/matrixTimelineTypes';

/** An event's `content` object. */
export type StateContent = Readonly<Record<string, unknown>>;

/** Whether a membership line adds someone to the room or takes someone out; the rest are neither. */
export type MembershipChange = 'joined' | 'left';

/** Who caused a state line. */
type StateLineActor = {
  readonly userId: string;
  /** The name to show, from `displayNameFor`. */
  readonly name: string;
};

/** One state event, as a muted line. */
export type MatrixStateLine = {
  readonly kind: 'state';
  readonly eventId: string;
  readonly sender: StateLineActor;
  /** `origin_server_ts`, milliseconds since the epoch. */
  readonly ts: number;
  /** The whole line, starting with `* `. */
  readonly text: string;
  /** Set on a membership line that joins or removes someone, else null. */
  readonly membershipChange: MembershipChange | null;
  /** The room a tombstone points to, the click target of its line; null on every other line. */
  readonly replacementRoomId: string | null;
};

/** A run of membership lines folded into one line; `lines` are what a click expands to. */
export type MatrixStateSummary = {
  readonly kind: 'summary';
  /** The event id of the first line of the run. */
  readonly eventId: string;
  /** The time of the first line of the run. */
  readonly ts: number;
  /** "N joined, M left", starting with `* `. */
  readonly text: string;
  readonly lines: readonly MatrixStateLine[];
};

/** What a state handler reads: the event, what it replaced and who is who. */
export type StateContext = {
  readonly event: TimelineEvent;
  /** `unsigned.prev_content`; empty when the server sent none. */
  readonly prev: StateContent;
  readonly members: MatrixMembers;
  /** The event's `state_key`. */
  readonly stateKey: string;
  /** The name of the event's sender. */
  readonly by: string;
};

/** A state handler's answer: the text of the line, or null when the event changes nothing worth a line. */
export type StateHandler = (context: StateContext) => string | null;
