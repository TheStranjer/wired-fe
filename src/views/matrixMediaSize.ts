/**
 * The sizes Matrix media is asked for and drawn at: the 320×240 scaled
 * thumbnail of an image or poster, the 32×32 and 96×96 cropped avatars, and
 * {@link fitSize}, which fits an image's own size into a box without ever
 * enlarging it. Pure.
 */
import type { MediaThumbnail } from '../api/matrix/media';

/** The thumbnail of an image or a video poster in a line. */
export const IMAGE_THUMBNAIL: MediaThumbnail = { w: 320, h: 240, method: 'scale' };

/** The avatar of a member list or rooms list row. */
export const AVATAR_SMALL: MediaThumbnail = { w: 32, h: 32, method: 'crop' };

/** The avatar of a room header. */
export const AVATAR_LARGE: MediaThumbnail = { w: 96, h: 96, method: 'crop' };

/** A size in CSS pixels. */
export type Size = { readonly width: number; readonly height: number };

/**
 * `width` by `height` shrunk, keeping its proportions, to fit inside `box`; an
 * image already inside keeps its size, and one with no usable size takes the
 * whole box.
 */
export function fitSize(width: number | null, height: number | null, box: MediaThumbnail): Size {
  if (width === null || height === null || width <= 0 || height <= 0) {
    return { width: box.w, height: box.h };
  }
  const scale = Math.min(1, box.w / width, box.h / height);
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}
