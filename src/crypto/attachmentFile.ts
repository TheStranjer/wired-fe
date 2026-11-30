/**
 * Reading the `file` object of an encrypted attachment out of an event's
 * content (WFE-395; spec "Sending encrypted attachments"). The content comes
 * from a remote server, so nothing is trusted: a `file` that is not exactly
 * what `v2` describes, or whose `url` is not a valid `mxc://` address, is not
 * a file at all.
 */
import type { EncryptedFile } from './attachments';
import { isRecord } from '../lib/guards';
import { parseMxc } from '../lib/mxc';

/** An encrypted file and where it is stored. */
export type EncryptedRef = EncryptedFile & { readonly url: string };

/** The key of {@link value}, or null when it is not an A256CTR JWK. */
function keyOf(value: unknown): EncryptedFile['key'] | null {
  if (!isRecord(value) || value['kty'] !== 'oct' || value['alg'] !== 'A256CTR') {
    return null;
  }
  const k = value['k'];
  return typeof k === 'string'
    ? { kty: 'oct', key_ops: ['encrypt', 'decrypt'], alg: 'A256CTR', k, ext: true }
    : null;
}

/** The SHA-256 of {@link value}'s `hashes`, or null when there is none. */
function hashOf(value: unknown): string | null {
  const sha256 = isRecord(value) ? value['sha256'] : null;
  return typeof sha256 === 'string' ? sha256 : null;
}

/**
 * The encrypted file {@link value} (an event's `file` or `info.thumbnail_file`)
 * describes, or null when it is not a well-formed `v2` file.
 */
export function readEncryptedFile(value: unknown): EncryptedRef | null {
  if (!isRecord(value) || value['v'] !== 'v2') {
    return null;
  }
  const url = value['url'];
  const iv = value['iv'];
  const key = keyOf(value['key']);
  const sha256 = hashOf(value['hashes']);
  if (typeof url !== 'string' || parseMxc(url) === null || typeof iv !== 'string') {
    return null;
  }
  return key === null || sha256 === null ? null : { url, key, iv, hashes: { sha256 }, v: 'v2' };
}
