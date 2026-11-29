/**
 * Tests for the Matrix device id of a sign-in: its format (10 characters from
 * A–Z and 0–9), the draw from `crypto.getRandomValues` by default, the redraw
 * of bytes that would bias the alphabet, and a new id every time.
 */
import { describe, expect, it, vi } from 'vitest';

import { createDeviceId } from './deviceId';

describe(createDeviceId, () => {
  it('is 10 characters from A–Z and 0–9', () => {
    for (let run = 0; run < 50; run += 1) {
      expect(createDeviceId()).toMatch(/^[A-Z0-9]{10}$/);
    }
  });

  it('draws from crypto.getRandomValues', () => {
    const draw = vi.spyOn(crypto, 'getRandomValues');

    createDeviceId();

    expect(draw).toHaveBeenCalledWith(expect.any(Uint8Array));

    draw.mockRestore();
  });

  it('differs from one sign-in to the next', () => {
    expect(createDeviceId()).not.toBe(createDeviceId());
  });

  it('maps bytes onto the alphabet, A first and 9 last', () => {
    const bytes = Uint8Array.of(0, 1, 25, 26, 27, 35, 36, 37, 61, 251);

    expect(createDeviceId(() => bytes)).toBe('ABZ019ABZ9');
  });

  it('redraws bytes that would favour some characters and uses only what it needs', () => {
    const draws = [
      Uint8Array.of(252, 253, 254, 255, 0, 0, 0, 0, 0, 0),
      Uint8Array.of(1, 1, 1, 1, 1, 1, 1, 1, 1, 1),
    ];
    const asked: number[] = [];

    const id = createDeviceId((length) => {
      asked.push(length);
      return draws.shift() ?? new Uint8Array(length);
    });

    expect(id).toBe('AAAAAABBBB');
    expect(asked).toStrictEqual([10, 10]);
  });
});
