/**
 * The Matrix device id of one sign-in (decision 20): 10 characters from A–Z
 * and 0–9, drawn with `crypto.getRandomValues`. It names the device in the
 * `urn:matrix:client:device:<deviceId>` scope, so it must be fresh for every
 * sign-in. Pure apart from the random source, which tests inject.
 */

/** The characters a device id is made of. */
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

/** How many characters a device id has. */
const LENGTH = 10;

/** The largest multiple of the alphabet size within a byte; bytes from it up are redrawn so every character is equally likely. */
const LIMIT = 252;

/** `length` cryptographically random bytes. */
function defaultRandom(length: number): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(length));
}

/** The alphabet characters {@link bytes} stand for, skipping the bytes that would bias the draw. */
function charactersOf(bytes: Uint8Array): string[] {
  return Array.from(bytes)
    .filter((byte) => byte < LIMIT)
    .map((byte) => ALPHABET.charAt(byte % ALPHABET.length));
}

/**
 * A fresh device id: {@link LENGTH} characters from A–Z and 0–9, from
 * {@link crypto}.{@link getRandomValues} — or from the injected
 * {@link random} source, which is asked for a number of bytes and may be
 * asked again when some of them were redrawn.
 */
export function createDeviceId(random: (length: number) => Uint8Array = defaultRandom): string {
  let id = '';
  while (id.length < LENGTH) {
    id += charactersOf(random(LENGTH)).join('');
  }
  return id.slice(0, LENGTH);
}
