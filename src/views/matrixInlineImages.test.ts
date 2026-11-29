/**
 * Tests for claiming the inline image placeholders of sanitized Matrix HTML:
 * each becomes a slot span carrying its address, text and clamped size, and a
 * second claim finds the same slots instead of making new ones.
 */
import { describe, expect, it } from 'vitest';

import { claimInlineImages } from './matrixInlineImages';

/** A root holding {@link html}. */
function rootOf(html: string): HTMLElement {
  const root = document.createElement('div');
  root.innerHTML = html;
  return root;
}

describe(claimInlineImages, () => {
  it('replaces each placeholder with a slot that holds what it said', () => {
    const root = rootOf(
      'a <img data-mxc="mxc://hs.example/a" alt="smile" width="64" height="48"> b',
    );

    const [image] = claimInlineImages(root);

    expect(root.querySelector('img')).toBeNull();
    expect(image).toMatchObject({ mxc: 'mxc://hs.example/a', alt: 'smile', width: 64, height: 48 });
    expect(root.contains(image?.host ?? null)).toBe(true);
    expect(root.textContent).toBe('a  b');
  });

  it('takes the whole thumbnail box when the placeholder has no size or text', () => {
    const [image] = claimInlineImages(rootOf('<img data-mxc="mxc://hs.example/a">'));

    expect(image).toMatchObject({ alt: '', width: 320, height: 240 });
  });

  it('shrinks an oversized image and ignores a size that is not digits', () => {
    const [big, odd] = claimInlineImages(
      rootOf(
        '<img data-mxc="mxc://hs.example/a" width="9999" height="9999">' +
          '<img data-mxc="mxc://hs.example/b" width="wide" height="-3">',
      ),
    );

    expect(big).toMatchObject({ width: 240, height: 240 });
    expect(odd).toMatchObject({ width: 320, height: 240 });
  });

  it('finds the same slots when claimed twice', () => {
    const root = rootOf('<img data-mxc="mxc://hs.example/a"><img data-mxc="mxc://hs.example/b">');

    const first = claimInlineImages(root);
    const second = claimInlineImages(root);

    expect(second.map((image) => image.host)).toStrictEqual(first.map((image) => image.host));
    expect(root.querySelectorAll('span')).toHaveLength(2);
  });

  it('finds nothing in HTML without placeholders', () => {
    expect(claimInlineImages(rootOf('<b>plain</b>'))).toStrictEqual([]);
  });
});
