/**
 * The composer windows' side of unsent drafts (WFE-465): the slice of the app
 * state the composers own, what a box remembers of how it was opened, and the
 * snapshots of composers that left the window list without sending, waiting
 * to be kept (src/views/useComposerDrafts). Pure.
 */

import { isAnonKey } from './anonAccount';
import type { BoxMemory } from './boxMemory';
import type { ComposerFields, ComposerMedia } from './draft';
import {
  type BoxSnapshot,
  type SavedDraft,
  composerAddressee,
  composerTarget,
  draftContext,
  draftFields,
} from './drafts';
import type { WindowsState } from '../windows/model';

/** What the app state holds for the composers. */
export type ComposerSlice = {
  /** The pane composers' drafts, by window id (./composerActions). */
  readonly composers: ReadonlyMap<string, ComposerFields>;
  /** The pane composers' attachments, by window id (./composerMedia). */
  readonly composerMedia: ReadonlyMap<string, readonly ComposerMedia[]>;
  /** Composers that closed without sending, not yet kept as drafts. */
  readonly closedDrafts: readonly BoxSnapshot[];
};

/** No composers at all. */
export function initialComposers(): ComposerSlice {
  return {
    composers: new Map<string, ComposerFields>(),
    composerMedia: new Map<string, readonly ComposerMedia[]>(),
    closedDrafts: [],
  };
}

/**
 * {@link fields} once the drafts keeper has looked at the box: what it was
 * opened with is remembered, and {@link saved} takes the prefill's place. A
 * half-typed post `/compose` moved in is the reader's own, so it stays under
 * the restored text. The same fields when the box was already looked at.
 */
export function openedFields(fields: ComposerFields, saved: SavedDraft | null): ComposerFields {
  if (fields.memory !== undefined) {
    return fields;
  }
  const moved = fields.moved === true;
  const opened = { ...draftFields(fields), ...(moved ? { text: '' } : {}) };
  if (saved === null) {
    return { ...fields, memory: { opened, restored: null, touched: false } };
  }
  return {
    ...(saved.language === undefined ? {} : { language: saved.language }),
    ...(saved.recipients === undefined ? {} : { recipients: saved.recipients }),
    // After the draft's language: one `--lang` gave on opening wins.
    ...fields,
    text: moved ? `${saved.text}\n${fields.text}` : saved.text,
    spoiler: saved.spoiler,
    visibility: saved.visibility,
    poll: saved.poll,
    memory: { opened, restored: { hadMedia: saved.hadMedia }, touched: false },
  };
}

/** {@link fields} marked as changed since the box was opened. */
export function touchedFields(fields: ComposerFields): ComposerFields {
  const { memory } = fields;
  return memory === undefined || memory.touched
    ? fields
    : { ...fields, memory: { ...memory, touched: true } };
}

/** {@link fields} back to what the box was opened with, its restored draft forgotten. */
export function discardedFields(fields: ComposerFields): ComposerFields {
  const { memory } = fields;
  if (memory === undefined) {
    return fields;
  }
  const { opened } = memory;
  return {
    ...fields,
    ...opened,
    poll: opened.poll,
    language: opened.language,
    recipients: opened.recipients,
    memory: { opened, restored: null, touched: false },
  };
}

/** {@link fields} after a send: emptied, with nothing left to save. */
export function sentFields(fields: ComposerFields): ComposerFields {
  const opened = { text: '', spoiler: '', visibility: fields.visibility };
  const memory: BoxMemory = { opened, restored: null, touched: false };
  return {
    ...fields,
    text: '',
    spoiler: '',
    poll: undefined,
    mediaIds: undefined,
    scheduleAt: undefined,
    moved: false,
    memory,
  };
}

/** A composer window as it would be kept; null when it has nobody to keep it for. */
function snapshotOf(
  accountKey: string | null,
  fields: ComposerFields,
  hasMedia: boolean,
): BoxSnapshot | null {
  const { memory } = fields;
  if (accountKey === null || isAnonKey(accountKey) || memory === undefined) {
    return null;
  }
  const { opened, restored, touched } = memory;
  return {
    accountKey,
    context: draftContext(composerTarget(fields)),
    box: 'composer',
    to: composerAddressee(fields),
    fields: draftFields(fields),
    opened,
    engaged: touched || restored !== null,
    hadMedia: hasMedia || restored?.hadMedia === true,
  };
}

/** The part of the app state the snapshots are read from. */
type Composing = ComposerSlice & { readonly windows: WindowsState };

/** The snapshots of the composers of {@link state} that {@link wanted} picks. */
export function composerSnapshots(
  state: Composing,
  wanted: (windowId: string) => boolean = () => true,
): readonly BoxSnapshot[] {
  return [...state.composers].flatMap(([windowId, fields]) => {
    if (!wanted(windowId)) {
      return [];
    }
    const win = state.windows.windows.find((candidate) => candidate.id === windowId);
    const hasMedia = (state.composerMedia.get(windowId) ?? []).length > 0;
    const snapshot = snapshotOf(win?.ref.accountKey ?? null, fields, hasMedia);
    return snapshot === null ? [] : [snapshot];
  });
}

/** {@link after} noting the composers {@link before} had and it dropped; the same state when none. */
export function noteClosedDrafts<S extends Composing>(before: S, after: S): S {
  const closed = composerSnapshots(before, (windowId) => !after.composers.has(windowId));
  return closed.length === 0
    ? after
    : { ...after, closedDrafts: [...after.closedDrafts, ...closed] };
}
