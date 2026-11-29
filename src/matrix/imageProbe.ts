/**
 * What the client learns of an image before it goes into a Matrix room
 * (WFE-388): its size in pixels, and, when it is over 800 px on its longest
 * side, a smaller copy made with a canvas for the message's thumbnail. An image
 * the browser cannot decode has no facts, and the message goes without them.
 */

/** The longest side, in pixels, of an image that needs no thumbnail, and of the thumbnail made for one that does. */
const THUMBNAIL_SIDE = 800;

/** A client-made copy of an image. */
type Thumbnail = {
  readonly blob: Blob;
  readonly w: number;
  readonly h: number;
};

/** The facts of an image: its pixel size and its thumbnail, null when it is small enough as it is. */
export type ImageFacts = {
  readonly w: number;
  readonly h: number;
  readonly thumbnail: Thumbnail | null;
};

/** {@link bitmap} drawn on a canvas of {@link size} and encoded as {@link type}; null when the browser cannot. */
async function encode(
  bitmap: ImageBitmap,
  size: { readonly w: number; readonly h: number },
  type: string,
): Promise<Blob | null> {
  const canvas = document.createElement('canvas');
  canvas.width = size.w;
  canvas.height = size.h;
  const context = canvas.getContext('2d');
  if (context === null) {
    return null;
  }
  context.drawImage(bitmap, 0, 0, size.w, size.h);
  return await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, type, 0.85);
  });
}

/** A copy of {@link bitmap} whose longest side is {@link THUMBNAIL_SIDE}; PNG stays PNG, anything else becomes JPEG. */
async function shrink(bitmap: ImageBitmap, source: string): Promise<Thumbnail | null> {
  const scale = THUMBNAIL_SIDE / Math.max(bitmap.width, bitmap.height);
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const blob = await encode(bitmap, { w, h }, source === 'image/png' ? 'image/png' : 'image/jpeg');
  return blob === null ? null : { blob, w, h };
}

/** The facts of {@link file}, or null when the browser cannot decode it as an image. */
export async function probeImage(file: Blob): Promise<ImageFacts | null> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return null;
  }
  const { width: w, height: h } = bitmap;
  const thumbnail = Math.max(w, h) > THUMBNAIL_SIDE ? await shrink(bitmap, file.type) : null;
  bitmap.close();
  return { w, h, thumbnail };
}
