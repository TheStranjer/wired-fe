/**
 * One window's line buffer: the scrollback's content as pure state
 * (AGENTS.md "Windows, like IRC buffers"). A buffer holds its lines oldest
 * first — client messages, posts, notifications — the window's label book,
 * the navigation mode's selection, the content warnings standing open, and
 * how far paging into older history has got. Every transition is a pure
 * function returning a new buffer; nothing here mutates the one it was
 * given, so the app reducer can compose these freely.
 */

import type { FeedData } from './feedItem';
import type { FollowData } from './followItem';
import type { PageCursor } from '../api/pagination';
import type { Account } from '../api/schemas/account';
import type { Notification } from '../api/schemas/notification';
import type { ScheduledStatus } from '../api/schemas/scheduledStatus';
import type { Scrobble } from '../api/schemas/scrobble';
import type { Status } from '../api/schemas/status';
import { EMPTY_LABEL_BOOK, type LabelBook } from '../windows/labels';

/** How a client message is emphasised: the levels src/ui/SystemLine draws. */
export type LineLevel = 'info' | 'warn' | 'error';

/** One client message in the scrollback: command output, a warning, an error. */
export type SystemLineData = {
  readonly kind: 'system';
  /** Identity stable for the life of the buffer, e.g. `sys:12`. */
  readonly key: string;
  /** The moment the client produced the message. */
  readonly date: Date;
  readonly level: LineLevel;
  readonly text: string;
  /** The text is decorative ASCII art (WFE-135): assistive technology skips
   * the whole line. Omitted for ordinary client messages. */
  readonly decorative?: boolean;
  /** A catch-up's gap marker in a feed (decision 21): the line stays before the
   * first item at or after this moment (ms). Omitted for every other message. */
  readonly gapAt?: number;
};

/** One post in the scrollback, as a timeline or thread line. */
export type PostLineData = {
  readonly kind: 'post';
  /** Identity stable for the life of the buffer; the status carries its own id. */
  readonly key: string;
  readonly status: Status;
  /** The key of the account that fetched this line (decision 14); null when unknown,
   * and commands then act as the window's account. */
  readonly accountKey: string | null;
  /** Every account that saw this line, the acting one first (a feed's merge, WFE-226);
   * omitted when only the fetching account did. */
  readonly seenBy?: readonly string[];
  /** A line of a profile's pinned footer, which stays at the bottom of the scrollback. */
  readonly pinned?: true;
};

/** One notification in the scrollback, the notifications window's line. */
export type NotificationLineData = {
  readonly kind: 'notification';
  /** Identity stable for the life of the buffer; the notification carries its own id. */
  readonly key: string;
  readonly notification: Notification;
  /** The key of the account that fetched this line (decision 14); null when unknown,
   * and commands then act as the window's account. */
  readonly accountKey: string | null;
  /** Every account that saw this line, the acting one first (a feed's merge, WFE-226);
   * omitted when only the fetching account did. */
  readonly seenBy?: readonly string[];
};

/** One listen in the scrollback, the listens window's line (decision 23). */
export type ListenLineData = {
  readonly kind: 'listen';
  /** Identity stable for the life of the buffer, e.g. `listen:12`. */
  readonly key: string;
  readonly scrobble: Scrobble;
};

/** Anything that can sit on a line of a window's scrollback. */
export type LineData = SystemLineData | PostLineData | NotificationLineData | ListenLineData;

/** Where the window's own content stands: never fetched, fetching, shown, failed. */
export type BufferLoad = 'idle' | 'loading' | 'loaded' | 'error';

/** One window's scrollback as pure state. */
export type Buffer = {
  /** The lines, oldest first; never more than SCROLLBACK_LIMIT of them. */
  readonly lines: readonly LineData[];
  /** The window's post labels (src/windows/labels); the buffer carries the book. */
  readonly labels: LabelBook;
  /** The line navigation mode sits on, null while none does. */
  readonly selectedKey: string | null;
  /** Keys of the lines whose content warning is currently open. */
  readonly revealed: ReadonlySet<string>;
  readonly load: BufferLoad;
  /** The cursor that fetches the next older page, null while none is known. */
  readonly olderCursor: PageCursor | null;
  /** Whether the older end of the history is reached. */
  readonly exhausted: boolean;
  /** Bumped to ask the window to load older items; kept until handled. */
  readonly olderRequests: number;
  /** Bumped to ask the window to fetch what is newer than it shows (decision 21). */
  readonly catchUps: number;
  /** A feed window's asks of single sources, by `sourceKey` (./bufferAsks); absent until one is made. */
  readonly sourceCatchUps?: ReadonlyMap<string, number>;
  /** A feed window's merged items (those held back included) and its sources' paging; absent elsewhere. */
  readonly feed?: FeedData;
  /** A follows window's accounts; absent elsewhere. */
  readonly follows?: FollowData;
  /** Which list a notifications or profile window holds (./notificationFilter); absent: the default. */
  readonly listKey?: string;
  /** A follow requests window's accounts, in server order; absent elsewhere. */
  readonly accounts?: readonly Account[];
  /** A scheduled window's posts, soonest first; absent until loaded and elsewhere. */
  readonly scheduled?: readonly ScheduledStatus[];
  /** The pinned footer has been filled; absent until then, and in every other window. */
  readonly pinsLoaded?: true;
};

/** The most lines one buffer holds; older lines drop off the top to make room. */
export const SCROLLBACK_LIMIT = 1000;

/** The buffer of a window that has shown nothing and fetched nothing. */
export const EMPTY_BUFFER: Buffer = {
  lines: [],
  labels: EMPTY_LABEL_BOOK,
  selectedKey: null,
  revealed: new Set<string>(),
  load: 'idle',
  olderCursor: null,
  exhausted: false,
  olderRequests: 0,
  catchUps: 0,
};

/**
 * The lines a buffer may hold: at most {@link SCROLLBACK_LIMIT} of them,
 * newest kept and oldest dropped. A list already within the limit comes
 * back as it is.
 */
export function capLines(lines: readonly LineData[]): readonly LineData[] {
  if (lines.length <= SCROLLBACK_LIMIT) {
    return lines;
  }
  return lines.slice(lines.length - SCROLLBACK_LIMIT);
}

/** Whether {@link line} belongs to the pinned footer. */
export function isPinned(line: LineData): boolean {
  return line.kind === 'post' && line.pinned === true;
}

/** {@link lines} with {@link added} at the bottom, above the pinned footer if there is one. */
export function joinBottom(
  lines: readonly LineData[],
  added: readonly LineData[],
): readonly LineData[] {
  const footer = lines.findIndex(isPinned);
  return footer < 0 ? [...lines, ...added] : lines.toSpliced(footer, 0, ...added);
}

/**
 * Append a client message at the bottom of the scrollback, keyed `sys:<seq>`,
 * and cap the result. `seq` is the caller's client-message counter, so keys
 * stay unique for the life of the buffer.
 */
export function appendSystem(
  buffer: Buffer,
  line: {
    readonly date: Date;
    readonly level: LineLevel;
    readonly text: string;
    readonly decorative?: boolean;
    readonly gapAt?: number;
  },
  seq: number,
): Buffer {
  const entry: SystemLineData = { kind: 'system', key: `sys:${String(seq)}`, ...line };
  return { ...buffer, lines: capLines(joinBottom(buffer.lines, [entry])) };
}

/**
 * Empty the scrollback, what `/clear` and Ctrl+L do to a window. The lines
 * fall away and the selection and open content warnings with them; the label
 * book, the load state and the paging into older history all stay.
 */
export function clearBuffer(buffer: Buffer): Buffer {
  return { ...buffer, lines: [], selectedKey: null, revealed: new Set<string>() };
}
