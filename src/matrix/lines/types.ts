/**
 * The line a Matrix room message becomes: the text of an IRC-style buffer
 * line, with what the view needs to dress it. Pure data; nothing here renders
 * (decision 15).
 */

/**
 * How a line reads: `text` is `m.text`, `notice` is `m.notice`, `emote` is
 * `m.emote` (its text already starts with `* name `), and `unsupported` is any
 * other msgtype, shown as its `body` under a muted "unsupported message" marker.
 */
export type MatrixLineVariant = 'text' | 'notice' | 'emote' | 'unsupported';

/** Who wrote a line. */
type MatrixLineSender = {
  readonly userId: string;
  /** The name to show, from `displayNameFor`. */
  readonly name: string;
};

/** One message of a Matrix room, as a line. */
export type MatrixLine = {
  /** The event id; an unsent local echo goes by its local id. */
  readonly eventId: string;
  readonly variant: MatrixLineVariant;
  readonly sender: MatrixLineSender;
  /** `origin_server_ts`, milliseconds since the epoch. */
  readonly ts: number;
  /** The signed-in user wrote it. */
  readonly isOwn: boolean;
  /** Local echo: the server has not confirmed it yet. */
  readonly pending: boolean;
  /** Local echo: sending failed. */
  readonly failed: boolean;
  /** The event was redacted; `text` is empty. */
  readonly redacted: boolean;
  /** An `m.replace` event changed the text. */
  readonly edited: boolean;
  /** The plain text, reply fallback stripped. */
  readonly text: string;
  /**
   * The `formatted_body`, unsanitised: only when `format` is
   * `org.matrix.custom.html`, else null. Never render it directly; the
   * sanitizing component is the one place HTML is shown.
   */
  readonly unsafeHtml: string | null;
  /** The event this one replies to, or null. */
  readonly replyTo: string | null;
};
