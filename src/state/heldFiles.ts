/**
 * Files held for a Matrix room (WFE-388): a Matrix homeserver takes the upload
 * when the post is sent, so while the focused window is a room `/attach`, a
 * drop or a paste keeps the file itself on a line of the command line's media
 * instead of uploading it to the instance. Such a line is `ready` at once, has
 * no `mediaId`, and is listed among the pending ids by its key, so a blank
 * line posts it and the review of alt text covers it. Just before the post
 * the held lines move from the draft's `mediaIds` into its `files`.
 */

import { mediaIdsOf } from './composerMedia';
import type { AttachedFile, ComposerMedia, Draft } from './draft';
import type { WindowKind } from '../windows/model';

/** The line that holds {@link file} under {@link key}, described as {@link description}. */
export function heldFile(key: string, file: File, description: string): ComposerMedia {
  return {
    key,
    name: file.name,
    status: 'ready',
    mediaId: null,
    previewUrl: null,
    description,
    file,
    error: '',
  };
}

/** Whether {@link kind} is a window whose posts upload files themselves: a Matrix room. */
export function holdsFiles(kind: WindowKind): boolean {
  return kind === 'room';
}

/**
 * What the next post of a window of {@link kind} carries from {@link items}:
 * the ids of the files the instance holds, and, in a Matrix room, the keys of
 * the files held for it.
 */
export function pendingFor(items: readonly ComposerMedia[], kind: WindowKind): readonly string[] {
  const held = items.flatMap((item) => (item.file === undefined ? [] : [item.key]));
  return holdsFiles(kind) ? [...mediaIdsOf(items), ...held] : mediaIdsOf(items);
}

/**
 * {@link draft} with the held files of {@link media} in its `files`, taken out
 * of its `mediaIds`; the same draft when none is held.
 */
export function withHeldFiles(draft: Draft, media: readonly ComposerMedia[]): Draft {
  const files: AttachedFile[] = media.flatMap((item) =>
    item.file === undefined ? [] : [{ file: item.file, description: item.description.trim() }],
  );
  if (files.length === 0) {
    return draft;
  }
  const held = new Set(media.flatMap((item) => (item.file === undefined ? [] : [item.key])));
  const { mediaIds, ...rest } = draft;
  const ids = (mediaIds ?? []).filter((id) => !held.has(id));
  return { ...rest, ...(ids.length === 0 ? {} : { mediaIds: ids }), files };
}
