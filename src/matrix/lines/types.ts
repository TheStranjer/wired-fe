/**
 * The line a Matrix room message becomes: the text of an IRC-style buffer
 * line, with what the view needs to dress it. Pure data; nothing here renders
 * (decision 15).
 */
import type { EncryptedRef } from '../../crypto/attachmentFile';
import type { MatrixReaction } from '../../state/matrixReactions';
import type { EventTrust, UtdReason } from '../../state/matrixTimelineTypes';

/**
 * How a line reads: `text` is `m.text`, `notice` is `m.notice`, `emote` is
 * `m.emote` (its text already starts with `* name `), and `unsupported` is any
 * other msgtype, shown as its `body` under a muted "unsupported message" marker.
 * `undecryptable` is an encrypted event with no clear form yet (WFE-389).
 */
export type MatrixLineVariant =
  'text' | 'notice' | 'emote' | 'unsupported' | 'undecryptable' | MatrixMediaKind;

/**
 * What a media message holds: `image` is `m.image`, `video` is `m.video`,
 * `audio` is `m.audio` and `file` is `m.file`.
 */
export type MatrixMediaKind = 'image' | 'video' | 'audio' | 'file';

/** The media of an `m.image`, `m.video`, `m.audio` or `m.file` message. */
export type MatrixMedia = {
  readonly kind: MatrixMediaKind;
  /** The `mxc://` address of the file. */
  readonly url: string;
  /** The `filename` when the message has one, else its `body`. */
  readonly name: string;
  readonly mimetype: string | null;
  /** The file size in bytes. */
  readonly size: number | null;
  /** The pixel width and height of an image or video. */
  readonly width: number | null;
  readonly height: number | null;
  /** The `mxc://` address of the poster or thumbnail the sender uploaded. */
  readonly thumbnailUrl: string | null;
  /** The key that opens the file, when it is encrypted (WFE-395); absent for a plain file. */
  readonly file?: EncryptedRef;
  /** The key that opens the thumbnail, when it is encrypted; absent otherwise. */
  readonly thumbnailFile?: EncryptedRef;
  /** The content type of an encrypted thumbnail (`thumbnail_info.mimetype`); absent for a plain one. */
  readonly thumbnailMimetype?: string | null;
};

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
  /** Why it was redacted, when the redaction gave a reason; absent on every other line. */
  readonly redactedReason?: string;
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
  /** Why an `undecryptable` line cannot be read yet; absent on every other line. */
  readonly undecryptable?: UtdReason;
  /** How far the sender's device is trusted, on a decrypted line (WFE-389, WFE-401); absent on a line that was never encrypted. */
  readonly trust?: EventTrust;
  /** The line was sent in the clear in an encrypted room (WFE-401); absent on every other line. */
  readonly unencrypted?: true;
  /** The file of an image, video, audio or file line; absent on every other line. */
  readonly media?: MatrixMedia;
  /** The reactions on the message (WFE-386), counted from the timeline; absent when it has none. */
  readonly reactions?: readonly MatrixReaction[];
};
