/**
 * Inline images of a sanitized Matrix HTML body. The sanitizer leaves each
 * `<img>` as a placeholder with a `data-mxc` address and no source (nothing
 * remote loads from it), so {@link claimInlineImages} swaps every placeholder
 * for an empty span the view can render a `MatrixImage` into. The marks live on
 * the span itself, which makes the claim safe to repeat (React's strict mode
 * runs a ref callback twice): a second call finds the spans the first made.
 */
import { IMAGE_THUMBNAIL, fitSize } from './matrixMediaSize';

/** The attribute that marks a span as an image's slot; it is ours, the sanitizer never lets one through. */
const SLOT = 'data-matrix-slot';

/** One inline image: the span to draw it in, its address and the size to draw it at. */
export type InlineImage = {
  /** Tells the images of one body apart: their place and address. */
  readonly id: string;
  readonly host: HTMLElement;
  readonly mxc: string;
  readonly alt: string;
  readonly width: number;
  readonly height: number;
};

/** A missing attribute as the empty string. */
function text(value: string | null | undefined): string {
  return value ?? '';
}

/** A pixel size written as digits, or null for anything else. */
function pixels(value: string | undefined): number | null {
  const size = Number(value);
  return Number.isInteger(size) && size > 0 ? size : null;
}

/** Replaces the placeholder `image` with a slot span that remembers what it said. */
function slotFor(image: Element): void {
  const host = document.createElement('span');
  host.setAttribute(SLOT, '');
  for (const name of ['data-mxc', 'alt', 'width', 'height']) {
    host.dataset[name.replace('data-', '')] = text(image.getAttribute(name));
  }
  image.replaceWith(host);
}

/** The slot spans of `root`, as the images they stand for. */
function slotsIn(root: ParentNode): readonly InlineImage[] {
  return [...root.querySelectorAll<HTMLElement>(`span[${SLOT}]`)].map((host, index) => {
    const { mxc, alt, width, height } = host.dataset;
    return {
      id: `${String(index)} ${text(mxc)}`,
      host,
      mxc: text(mxc),
      alt: text(alt),
      ...fitSize(pixels(width), pixels(height), IMAGE_THUMBNAIL),
    };
  });
}

/** Turns each image placeholder under `root` into a slot and returns every slot there. */
export function claimInlineImages(root: ParentNode): readonly InlineImage[] {
  for (const image of root.querySelectorAll('img[data-mxc]')) {
    slotFor(image);
  }
  return slotsIn(root);
}
