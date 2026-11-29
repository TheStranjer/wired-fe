/**
 * Tests for reading an image before it is sent (WFE-388): its size in pixels,
 * no thumbnail up to 800 px, a canvas-made thumbnail of 800 px on the longest
 * side above that (PNG stays PNG, other types become JPEG), and null when the
 * image cannot be decoded or the canvas cannot make the copy. The browser's
 * decoder and canvas are faked.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

import { probeImage } from './imageProbe';

/** Fakes `createImageBitmap` to decode into {@link width} by {@link height}; the `close` spy comes back. */
function decodeAs(width: number, height: number): ReturnType<typeof vi.fn> {
  const close = vi.fn();
  vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width, height, close }));
  return close;
}

/**
 * Fakes the canvas: `getContext` gives a drawing context unless {@link context}
 * is false, `toBlob` gives {@link blob}. `draw` is the drawing call, `encoded`
 * the content types `toBlob` was asked for.
 */
function fakeCanvas(
  context: boolean,
  blob: Blob | null,
): { draw: ReturnType<typeof vi.fn>; encoded: string[] } {
  const draw = vi.fn();
  const encoded: string[] = [];
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    () => (context ? { drawImage: draw } : null) as never,
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback, type) => {
    encoded.push(type ?? '');
    callback(blob);
  });
  return { draw, encoded };
}

describe(probeImage, () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('gives the size of a small image and no thumbnail', async () => {
    const close = decodeAs(800, 600);

    const facts = await probeImage(new Blob([], { type: 'image/png' }));

    expect(facts).toStrictEqual({ w: 800, h: 600, thumbnail: null });
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('shrinks a big image to 800 px on its longest side with a canvas', async () => {
    decodeAs(1600, 1000);
    const jpeg = new Blob([new Uint8Array(3)], { type: 'image/jpeg' });
    const { draw } = fakeCanvas(true, jpeg);

    const facts = await probeImage(new Blob([], { type: 'image/webp' }));

    expect(facts).toStrictEqual({ w: 1600, h: 1000, thumbnail: { blob: jpeg, w: 800, h: 500 } });
    expect(draw).toHaveBeenCalledWith(expect.anything(), 0, 0, 800, 500);
  });

  it('keeps a PNG a PNG and a tall image tall', async () => {
    decodeAs(400, 1600);
    const { encoded } = fakeCanvas(true, new Blob([], { type: 'image/png' }));

    const facts = await probeImage(new Blob([], { type: 'image/png' }));

    expect(facts?.thumbnail).toMatchObject({ w: 200, h: 800 });
    expect(encoded).toStrictEqual(['image/png']);
  });

  it('has no thumbnail when the canvas has no drawing context', async () => {
    decodeAs(2000, 2000);
    fakeCanvas(false, null);

    const facts = await probeImage(new Blob([], { type: 'image/png' }));

    expect(facts).toStrictEqual({ w: 2000, h: 2000, thumbnail: null });
  });

  it('has no thumbnail when the canvas makes no blob', async () => {
    decodeAs(2000, 2000);
    fakeCanvas(true, null);

    const facts = await probeImage(new Blob([], { type: 'image/png' }));

    expect(facts).toStrictEqual({ w: 2000, h: 2000, thumbnail: null });
  });

  it('is null for an image the browser cannot decode', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn().mockRejectedValue(new Error('no')));

    await expect(probeImage(new Blob([], { type: 'image/png' }))).resolves.toBeNull();
  });
});
