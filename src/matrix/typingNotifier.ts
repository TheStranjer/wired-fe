/**
 * When to tell a room the reader is typing (WFE-376). Pure but for the clock
 * and the sender it is given: {@link TypingNotifier.update} is called with the
 * room the reader types in (or null) every time the line or the focus changes,
 * and sends `typing: true` when the reader starts and again at most every 20
 * seconds while they go on, and `typing: false` when they stop or move to
 * another room. The homeserver forgets a typing notice after 30 seconds, so
 * the 20 second repeat keeps it shown without a call per keystroke.
 */

/** The room the reader types in. */
export type TypingTarget = {
  readonly accountKey: string;
  readonly roomId: string;
};

/** How long after a `typing: true` the next one may go, in milliseconds. */
const TYPING_REPEAT_MS = 20_000;

/** What reports the reader's typing to the rooms. */
export type TypingNotifier = {
  /** The reader now types in {@link target}, or types nowhere when it is null. */
  readonly update: (target: TypingTarget | null) => void;
};

/** What the notifier last told: which room, and when. */
type Told = { readonly target: TypingTarget; readonly at: number };

/** Whether both name the same room of the same account. */
function sameRoom(a: TypingTarget, b: TypingTarget): boolean {
  return a.accountKey === b.accountKey && a.roomId === b.roomId;
}

/**
 * A {@link TypingNotifier} that calls {@link send} to say a room's reader types
 * (`true`) or stopped (`false`), reading the time in milliseconds from {@link now}.
 */
export function createTypingNotifier(
  send: (target: TypingTarget, typing: boolean) => void,
  now: () => number,
): TypingNotifier {
  let told: Told | null = null;
  return {
    update: (target) => {
      if (told !== null && (target === null || !sameRoom(told.target, target))) {
        send(told.target, false);
        told = null;
      }
      if (target !== null && (told === null || now() - told.at >= TYPING_REPEAT_MS)) {
        send(target, true);
        told = { target, at: now() };
      }
    },
  };
}
