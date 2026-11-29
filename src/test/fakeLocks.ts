/**
 * A stand-in for `navigator.locks` (the Web Locks API, absent from jsdom): an
 * exclusive lock per name, held while the callback's promise is pending.
 * `ifAvailable` answers the callback with null when the name is held. Only the
 * part of the API the crypto owner uses is there. {@link installFakeLocks}
 * puts it on `navigator`; {@link FakeLocks.hold} takes a name as another tab.
 */
import { vi } from 'vitest';

/** The fake: what the code under test sees, plus what a test uses to play the other tab. */
export type FakeLocks = {
  /** The names held right now. */
  readonly held: () => readonly string[];
  /** Takes {@link name} as another tab; the returned function lets it go. */
  readonly hold: (name: string) => () => void;
  /** Every `request` made, as its lock name. */
  readonly requested: string[];
};

/** The options the owner passes. */
type Options = { readonly ifAvailable: boolean };

/** A new fake, installed on `navigator.locks` until {@link removeFakeLocks}. */
export function installFakeLocks(): FakeLocks {
  const names = new Set<string>();
  const requested: string[] = [];
  const request = vi.fn(
    async <T>(
      name: string,
      _options: Options,
      callback: (lock: Lock | null) => Promise<T>,
    ): Promise<T> => {
      requested.push(name);
      if (names.has(name)) {
        return await callback(null);
      }
      names.add(name);
      try {
        return await callback({ name, mode: 'exclusive' });
      } finally {
        names.delete(name);
      }
    },
  );
  Object.defineProperty(navigator, 'locks', { value: { request }, configurable: true });
  return {
    held: () => [...names],
    hold: (name) => {
      names.add(name);
      return () => {
        names.delete(name);
      };
    },
    requested,
  };
}

/** Takes the fake off `navigator`. */
export function removeFakeLocks(): void {
  Reflect.deleteProperty(navigator, 'locks');
}
