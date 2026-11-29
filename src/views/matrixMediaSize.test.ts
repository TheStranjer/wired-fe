/** Tests for fitting Matrix media into its thumbnail box. */
import { describe, expect, it } from 'vitest';

import { AVATAR_LARGE, AVATAR_SMALL, IMAGE_THUMBNAIL, fitSize } from './matrixMediaSize';

describe('the thumbnail sizes', () => {
  it('are 320x240 scaled, and 32x32 and 96x96 cropped', () => {
    expect(IMAGE_THUMBNAIL).toStrictEqual({ w: 320, h: 240, method: 'scale' });
    expect(AVATAR_SMALL).toStrictEqual({ w: 32, h: 32, method: 'crop' });
    expect(AVATAR_LARGE).toStrictEqual({ w: 96, h: 96, method: 'crop' });
  });
});

describe(fitSize, () => {
  it('shrinks a wide image to the box width', () => {
    expect(fitSize(640, 240, IMAGE_THUMBNAIL)).toStrictEqual({ width: 320, height: 120 });
  });

  it('shrinks a tall image to the box height', () => {
    expect(fitSize(300, 480, IMAGE_THUMBNAIL)).toStrictEqual({ width: 150, height: 240 });
  });

  it('never enlarges a small image', () => {
    expect(fitSize(100, 50, IMAGE_THUMBNAIL)).toStrictEqual({ width: 100, height: 50 });
  });

  it.each([
    [null, 10],
    [10, null],
    [0, 10],
    [10, 0],
  ])('takes the whole box for the size %j x %j', (width, height) => {
    expect(fitSize(width, height, IMAGE_THUMBNAIL)).toStrictEqual({ width: 320, height: 240 });
  });
});
