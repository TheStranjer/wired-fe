/**
 * The text of a docked box (the thread's and the DM's) with its unsent draft
 * (WFE-465). Until the reader changes it the box shows the kept draft, else
 * its prefill. Leaving the box — it unmounts because its pane shows something
 * else or its window closed, or the page goes away — keeps what the reader
 * left (src/state/drafts); a send and Discard delete the draft.
 */

import { useEffect, useRef, useState } from 'react';

import { useDraftShelf, useShownDrafts } from './DraftShelfContext';
import { isAnonKey } from '../state/anonAccount';
import type { ComposerFields } from '../state/draft';
import {
  type BoxSnapshot,
  type DraftBox,
  type SavedDraft,
  draftFields,
  keepBox,
} from '../state/drafts';

/** Which box this is, and what it opens with. */
export type BoxSpec = {
  /** Whose draft it is; null for a box that keeps none. */
  readonly accountKey: string | null;
  readonly context: string;
  readonly box: DraftBox;
  readonly to: string;
  /** The prefill; null while it is not known yet. */
  readonly opened: ComposerFields | null;
  /** How many attachments the box holds. */
  readonly mediaCount: number;
};

/** The box's text and what can happen to it. */
export type BoxDraft = {
  readonly fields: ComposerFields;
  /** Set while the box holds a restored draft. */
  readonly restored: { readonly mediaLost: boolean } | null;
  readonly setFields: (fields: ComposerFields) => void;
  /** The send went through: the box empties and its draft goes. */
  readonly sent: () => void;
  /** Back to the prefill, and the draft goes. */
  readonly discard: () => void;
};

/** What a box with no prefill yet holds. */
const WAITING: ComposerFields = { text: '', spoiler: '', visibility: 'public' };

/** What the reader made of the box, and the draft it started from. */
type Typed = { readonly fields: ComposerFields; readonly from: SavedDraft | null };

/** The box as it would be kept; null while the reader has not changed it. */
function snapshotOf(spec: BoxSpec, key: string | null, typed: Typed | null): BoxSnapshot | null {
  const { opened, context, box, to, mediaCount } = spec;
  if (key === null || opened === null || typed === null) {
    return null;
  }
  return {
    accountKey: key,
    context,
    box,
    to,
    fields: draftFields(typed.fields),
    opened: draftFields(opened),
    engaged: true,
    hadMedia: mediaCount > 0 || typed.from?.hadMedia === true,
  };
}

/** Keep the latest snapshot when the box unmounts or the page goes. */
function useKeepOnLeave(snapshot: BoxSnapshot | null): void {
  const shelf = useDraftShelf();
  const latestRef = useRef<BoxSnapshot | null>(null);
  useEffect(() => {
    latestRef.current = snapshot;
  });
  useEffect(() => {
    const keep = (): void => {
      if (latestRef.current !== null) {
        keepBox(shelf, latestRef.current);
      }
    };
    window.addEventListener('pagehide', keep);
    return () => {
      window.removeEventListener('pagehide', keep);
      keep();
    };
  }, [shelf]);
}

/** The prefill with the kept draft in its place. */
function shown(opened: ComposerFields, saved: SavedDraft | null): ComposerFields {
  return saved === null ? opened : { ...opened, ...draftFields(saved) };
}

/** The text of the box {@link spec} describes. */
export function useBoxDraft(spec: BoxSpec): BoxDraft {
  const shelf = useShownDrafts();
  const [typed, setTyped] = useState<Typed | null>(null);
  const { context, opened } = spec;
  const key = isAnonKey(spec.accountKey) ? null : spec.accountKey;
  const saved = opened === null ? null : shelf.find(key, context);
  const from = typed === null ? saved : typed.from;
  useKeepOnLeave(snapshotOf(spec, key, typed));
  const clear = (): void => {
    shelf.remove(key, context);
    setTyped(null);
  };
  return {
    fields: typed?.fields ?? (opened === null ? WAITING : shown(opened, saved)),
    restored: from === null ? null : { mediaLost: from.hadMedia && spec.mediaCount === 0 },
    setFields: (fields) => {
      setTyped({ fields, from });
    },
    sent: clear,
    discard: clear,
  };
}
