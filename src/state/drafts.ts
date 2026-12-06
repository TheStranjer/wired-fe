/**
 * Unsent drafts as pure rules (decision 17, WFE-465, after Wired Droid's
 * `DraftKeeper`): the context a draft belongs to, whether a box holds anything
 * worth saving, and what leaving a box does to the draft kept for it. A draft
 * belongs to an account and a context: `new`, `reply:<status id>`,
 * `quote:<status id>`, `edit:<status id>` or `dm:<recipient handle>` (a DM
 * window knows its recipient by handle). Where drafts are kept is the
 * {@link DraftShelf} the app hands in (src/storage/draftShelf).
 */

import type { DraftFields } from './boxMemory';
import type { ComposerFields } from './draft';

/** What a draft is written about. */
export type DraftTarget =
  | { readonly kind: 'new' }
  | { readonly kind: 'reply' | 'quote' | 'edit' | 'dm'; readonly id: string };

/** Which kind of box a draft was left in. */
export type DraftBox = 'composer' | 'thread' | 'dm';

/** A draft before it is kept. */
type NewDraft = DraftFields & {
  readonly context: string;
  readonly box: DraftBox;
  /** The handle the post answers, quotes or goes to; empty for none. */
  readonly to: string;
  /** The box had attachments, which are not kept. */
  readonly hadMedia: boolean;
};

/** A kept draft. */
export type SavedDraft = NewDraft & {
  /** When it was saved, ms since the epoch. */
  readonly savedAt: number;
};

/** Where drafts are kept, by account key; a null key has none. */
export type DraftShelf = {
  /** The account's drafts, newest first. */
  readonly list: (accountKey: string | null) => readonly SavedDraft[];
  readonly find: (accountKey: string | null, context: string) => SavedDraft | null;
  /** Keeps the draft in place of any other of its context. */
  readonly put: (accountKey: string, draft: NewDraft) => void;
  readonly remove: (accountKey: string | null, context: string) => void;
  /** Calls `listener` after every change; answers the way to stop. */
  readonly subscribe: (listener: () => void) => () => void;
  /** A number that grows with every change. */
  readonly version: () => number;
};

/** One box as it is left. */
export type BoxSnapshot = {
  readonly accountKey: string;
  readonly context: string;
  readonly box: DraftBox;
  readonly to: string;
  readonly fields: DraftFields;
  /** What the box was opened with. */
  readonly opened: DraftFields;
  /** The reader changed the box, or it restored a draft. */
  readonly engaged: boolean;
  readonly hadMedia: boolean;
};

/** The context key of {@link target}. */
export function draftContext(target: DraftTarget): string {
  if (target.kind === 'new') {
    return 'new';
  }
  const id = target.kind === 'dm' ? target.id.toLowerCase() : target.id;
  return `${target.kind}:${id}`;
}

/** The target a context key names; null for anything else. */
export function parseDraftContext(context: string): DraftTarget | null {
  if (context === 'new') {
    return { kind: 'new' };
  }
  const match = /^(reply|quote|edit|dm):(.+)$/u.exec(context);
  const [, kind, id] = match ?? [];
  if (id === undefined) {
    return null;
  }
  return { kind: kind as 'reply' | 'quote' | 'edit' | 'dm', id };
}

/** What a composer's draft is about: the post it is bound to, else a new post. */
export function composerTarget(fields: ComposerFields): DraftTarget {
  const { inReplyTo, quoteOf, editing } = fields;
  if (inReplyTo !== undefined) {
    return { kind: 'reply', id: inReplyTo.status.id };
  }
  if (quoteOf !== undefined) {
    return { kind: 'quote', id: quoteOf.status.id };
  }
  return editing === undefined ? { kind: 'new' } : { kind: 'edit', id: editing.status.id };
}

/** The handle a composer's post answers or quotes; empty for none. */
export function composerAddressee(fields: ComposerFields): string {
  return (fields.inReplyTo ?? fields.quoteOf)?.status.account.acct ?? '';
}

/** The parts of {@link fields} a draft keeps; never media. */
export function draftFields(fields: DraftFields | ComposerFields): DraftFields {
  const { text, spoiler, visibility, poll, language, recipients } = fields;
  return {
    text,
    spoiler,
    visibility,
    ...(poll === undefined ? {} : { poll }),
    ...(language === undefined ? {} : { language }),
    ...(recipients === undefined || recipients.all.length === 0 ? {} : { recipients }),
  };
}

/**
 * Whether anything in {@link fields} goes beyond what the box was
 * {@link opened} with: text of the reader's own (blank and the prefill are
 * not), a content warning of their own, another audience, or a poll.
 */
export function worthSaving(fields: DraftFields, opened: DraftFields): boolean {
  const text = fields.text.trim();
  const wrote = text !== '' && text !== opened.text.trim();
  const warned = fields.spoiler !== '' && fields.spoiler !== opened.spoiler;
  return wrote || warned || fields.visibility !== opened.visibility || fields.poll !== undefined;
}

/**
 * What leaving a box does: a box worth saving overwrites the draft of its
 * context; one the reader emptied deletes it; an untouched one leaves it be.
 */
export function keepBox(shelf: DraftShelf, snapshot: BoxSnapshot): void {
  const { accountKey, context, box, to, hadMedia, fields, opened } = snapshot;
  if (worthSaving(fields, opened)) {
    shelf.put(accountKey, { ...draftFields(fields), context, box, to, hadMedia });
  } else if (snapshot.engaged) {
    shelf.remove(accountKey, context);
  }
}
