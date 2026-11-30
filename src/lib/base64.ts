/**
 * Base64 for Matrix (WFE-392): written without padding, as the spec's
 * "unpadded base64", and read with or without it, because some
 * implementations write the padded form.
 */

/** {@link bytes} as unpadded base64. */
export function toBase64(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replace(/=+$/u, '');
}

/** The bytes {@link text} encodes, padded or not; null when it is not base64. */
export function fromBase64(text: string): Uint8Array<ArrayBuffer> | null {
  try {
    return Uint8Array.from(atob(text), (char) => char.charCodeAt(0));
  } catch {
    return null;
  }
}
