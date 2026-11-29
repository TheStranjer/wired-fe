/**
 * The `matrix` capability (decision 5, docs/MATRIX.md): whether the instance
 * also serves Matrix and where. Its `/.well-known/matrix/client` names a base
 * URL, which must be https (http only for a local host, the rule of
 * `isAllowedInstanceUrl`) and on the instance's own origin, since the CSP
 * allows no other; the homeserver's `/_matrix/client/versions` must list
 * `v1.11` or newer. Anything else — no well-known, a failed request, a
 * refused URL, an old server — means no Matrix: null, never a failed detection.
 */
import { fetchMatrixBaseUrl, fetchMatrixVersions } from '../api/matrix/discovery';
import { isAllowedInstanceUrl } from '../lib/origin';

/** Where an instance's Matrix homeserver is and what it speaks. */
export type MatrixCapability = {
  /** The homeserver base URL, on the instance origin, without a trailing slash. */
  readonly baseUrl: string;
  /** The spec versions the homeserver lists, e.g. `v1.11`. */
  readonly versions: readonly string[];
  /** The homeserver's unstable features, by name. */
  readonly unstableFeatures: Readonly<Record<string, boolean>>;
};

/** The oldest spec version WiredFE speaks, `v1.11`: its major number. */
const MIN_MAJOR = 1;

/** The minor number of the oldest spec version WiredFE speaks, `v1.11`. */
const MIN_MINOR = 11;

/** A spec version such as `v1.11` or `v1.12.1`; the legacy `r0.x` ones do not match. */
const VERSION = /^v(\d+)\.(\d+)(?:\.\d+)?$/u;

/** Whether {@link version} is `v1.11` or newer. */
function isSupportedVersion(version: string): boolean {
  const match = VERSION.exec(version);
  const major = Number(match?.[1] ?? 0);
  const minor = Number(match?.[2] ?? 0);
  return major > MIN_MAJOR || (major === MIN_MAJOR && minor >= MIN_MINOR);
}

/**
 * The base URL {@link published} names, without trailing slashes, when it is
 * allowed and on {@link origin}; null when it is not a URL, not allowed, or
 * on another origin.
 */
function usableBaseUrl(published: string, origin: string): string | null {
  try {
    const url = new URL(published);
    if (!isAllowedInstanceUrl(url) || url.origin !== origin) {
      return null;
    }
    return `${url.origin}${url.pathname}`.replace(/\/+$/u, '');
  } catch {
    return null;
  }
}

/**
 * Reads the Matrix capability of the instance at {@link origin}: null when it
 * has none or it is unusable, as listed in this module's description.
 */
export async function detectMatrix(
  origin: string,
  signal?: AbortSignal,
): Promise<MatrixCapability | null> {
  const published = await fetchMatrixBaseUrl(origin, signal);
  const baseUrl = published.ok ? usableBaseUrl(published.value, origin) : null;
  if (baseUrl === null) {
    return null;
  }
  const answer = await fetchMatrixVersions(baseUrl, signal);
  if (!answer.ok || !answer.value.versions.some(isSupportedVersion)) {
    return null;
  }
  return { baseUrl, ...answer.value };
}
