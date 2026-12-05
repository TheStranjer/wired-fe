/**
 * What a buffer remembers about posts that are new to its reader (decision 21):
 * the data ./bufferFresh moves along. Types only, so ./buffer can name them.
 */

/** The latest jump to new posts: the line to scroll to, and how many jumps so far. */
type Jump = {
  readonly key: string;
  readonly seq: number;
};

/** The new lines of one buffer. */
export type Fresh = {
  /** Keys of the lines that arrived while the window was not attended: the divider's. */
  readonly divided: readonly string[];
  /** Whether the reader has scrolled up from the bottom. */
  readonly away: boolean;
  /** Keys of the lines that arrived below the reader since they scrolled up: the button's. */
  readonly below: readonly string[];
  readonly jump: Jump | null;
};
