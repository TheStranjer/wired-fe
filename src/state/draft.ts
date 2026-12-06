/**
 * The draft: one unfinished post as the command line and the window kinds hold
 * it before anything is sent (AGENTS.md "Layout": src/state is the pure app
 * state, and this lives here so both the command layer and the window kinds —
 * which may import state — can share the shape). {@link draftToNewStatus}
 * turns one into the API's create payload, filling visibility from the
 * reader's default and dropping an empty content warning, so nothing reaches
 * the server as a blank spoiler.
 */

import type { BoxMemory } from './boxMemory';
import { addressed } from './draftAddressing';
import { type Recipients, addressedAccts } from './recipients';
import type { NewStatus } from '../api/endpoints/statusWrite';
import type { Status, Visibility } from '../api/schemas/status';
import { twoLetterCode } from '../lib/languageCode';

/** One post in progress: the text plus everything optional about sending it. */
export type Draft = {
  /** The post text, as typed. */
  readonly text: string;
  /** The content warning shown instead of the text; empty means none. */
  readonly spoilerText?: string;
  /** Who may see it; absent means the reader's default audience. */
  readonly visibility?: Visibility;
  /** Ids of already-uploaded media attachments, in order. */
  readonly mediaIds?: readonly string[];
  /** The poll to attach, in the shape {@link NewStatus} sends. */
  readonly poll?: NonNullable<NewStatus['poll']>;
  /** The status this answers; a reply in a thread sets it. */
  readonly inReplyToId?: string;
  /** The status this quotes. */
  readonly quoteId?: string;
  /** Post it later, at this ISO 8601 UTC time (decision 25). */
  readonly scheduledAt?: string;
  /** The post's ISO 639-1 language; empty sends none, absent takes the default (./postLanguage). */
  readonly language?: string;
  /** Accts without a leading `@` the post is addressed to; sent only where explicit addressing works. */
  readonly to?: readonly string[];
};

/** The draft's content warning and language as sent; an empty one counts as unset. */
function writtenExtras({
  spoilerText,
  language,
}: Draft): Pick<NewStatus, 'spoilerText' | 'language'> {
  return {
    ...(spoilerText === undefined || spoilerText === '' ? {} : { spoilerText }),
    ...(language === undefined || language === '' ? {} : { language }),
  };
}

/**
 * The {@link NewStatus} to send for {@link draft}: the text and the audience
 * (the draft's own when it names one, {@link defaultVisibility} otherwise),
 * plus every other field the draft set; an empty spoilerText or language counts as unset.
 * Recipients go along only when {@link explicitAddressing} is true.
 */
export function draftToNewStatus(
  draft: Draft,
  defaultVisibility: Visibility,
  explicitAddressing = false,
): NewStatus {
  return {
    status: draft.text,
    ...writtenExtras(draft),
    ...addressed(draft.to, explicitAddressing),
    visibility: draft.visibility ?? defaultVisibility,
    ...(draft.mediaIds === undefined ? {} : { mediaIds: draft.mediaIds }),
    ...(draft.poll === undefined ? {} : { poll: draft.poll }),
    ...(draft.inReplyToId === undefined ? {} : { inReplyToId: draft.inReplyToId }),
    ...(draft.quoteId === undefined ? {} : { quoteId: draft.quoteId }),
    ...(draft.scheduledAt === undefined ? {} : { scheduledAt: draft.scheduledAt }),
  };
}

/** The post a bound composer answers, quotes or edits (WFE-244, WFE-262, WFE-268) and the account of the line it came from. */
type BoundPost = {
  /** The bound post, shown dimly above the text; its id is the draft's `inReplyToId` or `quoteId`. */
  readonly status: Status;
  /** The account that fetched the line (decision 14); the one the post goes out as. */
  readonly accountKey: string | null;
};

/** What a composer's fields hold: the text, the content-warning line and the audience. */
export type ComposerFields = {
  readonly text: string;
  /** The content warning line; empty means none. */
  readonly spoiler: string;
  readonly visibility: Visibility;
  /** The poll being edited (WFE-206), options as typed; absent while the poll editor is off. */
  readonly poll?: Draft['poll'];
  /** Ids of uploaded media the post carries; a poll and media exclude each other. */
  readonly mediaIds?: readonly string[] | undefined;
  /** The post this answers, for a reply composer; absent for a plain one (WFE-244). */
  readonly inReplyTo?: BoundPost;
  /** The post this quotes, for a quote composer; absent for a plain one (WFE-262). */
  readonly quoteOf?: BoundPost;
  /** The own post this rewrites, for an edit composer; absent for a plain one (WFE-268). */
  readonly editing?: BoundPost;
  /**
   * When to post, as the `datetime-local` input holds it (local time, decision
   * 20): absent while scheduling is off, empty while no time is picked yet.
   */
  readonly scheduleAt?: string | undefined;
  /** The command line's half-typed post was moved in, so the text is no prefill (WFE-465). */
  readonly moved?: boolean;
  /** Set once the drafts keeper has looked at the box (WFE-465). */
  readonly memory?: BoxMemory;
  /** The language picked in this box; empty is "none", absent while nothing was picked. */
  readonly language?: string | undefined;
  /** Who a reply answers, and who of them it is addressed to (WFE-477). */
  readonly recipients?: Recipients | undefined;
};

/** The language the box picked, else the replied-to post's; nothing when neither has one. */
function languageOf(fields: ComposerFields): Pick<Draft, 'language'> {
  const language = fields.language ?? twoLetterCode(fields.inReplyTo?.status.language);
  return language === null ? {} : { language };
}

/**
 * The draft the composer's fields stand for: the warning is dropped when
 * empty, the poll's options are trimmed, and no media list is sent when empty;
 * a reply composer's draft answers the post it is bound to and a quote composer's quotes it.
 */
export function fieldsToDraft(fields: ComposerFields): Draft {
  const { poll, mediaIds, inReplyTo, quoteOf } = fields;
  const to = addressedAccts(fields.recipients);
  return {
    text: fields.text,
    ...(to.length === 0 ? {} : { to }),
    ...(inReplyTo === undefined ? {} : { inReplyToId: inReplyTo.status.id }),
    ...(quoteOf === undefined ? {} : { quoteId: quoteOf.status.id }),
    ...(fields.spoiler === '' ? {} : { spoilerText: fields.spoiler }),
    visibility: fields.visibility,
    ...(mediaIds === undefined || mediaIds.length === 0 ? {} : { mediaIds }),
    ...(poll === undefined
      ? {}
      : { poll: { ...poll, options: poll.options.map((option) => option.trim()) } }),
    ...languageOf(fields),
  };
}

/** One attachment line of a pane composer: a file on its way to the instance, or already there. */
export type ComposerMedia = {
  /** A key of this line alone, so a late upload answer finds its line again. */
  readonly key: string;
  /** The file's own name. */
  readonly name: string;
  readonly status: 'uploading' | 'ready' | 'failed';
  /** The instance's id of the attachment, once it accepted the file. */
  readonly mediaId: string | null;
  /** The thumbnail of an image the instance accepted. */
  readonly previewUrl: string | null;
  /** The alt text the reader typed; empty means none. */
  readonly description: string;
  /** The alt text the file went up with, which the instance already holds; absent when none was sent along. */
  readonly sent?: string;
  /** Why the upload failed; empty while it did not. */
  readonly error: string;
};

/**
 * {@link draft} with the ids of {@link pending} (media ids) when it names none of its
 * own (WFE-126); the same draft otherwise, so a window that already picked its
 * media keeps exactly that list.
 */
export function withPendingMedia(draft: Draft, pending: readonly string[]): Draft {
  const carries = draft.mediaIds !== undefined && draft.mediaIds.length > 0;
  if (carries || pending.length === 0) {
    return draft;
  }
  return { ...draft, mediaIds: pending };
}
