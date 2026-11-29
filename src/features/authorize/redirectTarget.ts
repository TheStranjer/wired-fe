/**
 * Where an authorization answer may send the browser (WFE-168, WFE-404): the
 * instance says where to go next. Any absolute URI is accepted except schemes
 * the browser would run or render itself (`javascript:`, `data:` and the
 * like), and the out-of-band URN is handled separately. Custom schemes are
 * allowed because native apps use them as redirect URIs (RFC 8252 section
 * 7.1), and wired-be has already matched the URI against the app's
 * registration. Pure.
 */

/** The redirect URI of an app that wants the code shown instead of delivered. */
export const OOB_URI = 'urn:ietf:wg:oauth:2.0:oob';

/**
 * Schemes the browser would run or render itself. `urn:` is blocked because
 * the only valid `urn:` redirect is the exact out-of-band URN, handled first.
 */
const BLOCKED_PROTOCOLS: ReadonlySet<string> = new Set([
  'javascript:',
  'data:',
  'vbscript:',
  'file:',
  'blob:',
  'about:',
  'filesystem:',
  'urn:',
]);

/** Where an answer sends the browser: to a URL, or nowhere (the out-of-band URN). */
export type RedirectTarget =
  { readonly kind: 'url'; readonly url: string } | { readonly kind: 'oob' };

/**
 * The target {@link uri} stands for, or null when it is not an absolute URI or
 * its scheme is one the browser would run or render itself.
 */
export function redirectTarget(uri: string): RedirectTarget | null {
  if (uri === OOB_URI) {
    return { kind: 'oob' };
  }
  try {
    const url = new URL(uri);
    return BLOCKED_PROTOCOLS.has(url.protocol) ? null : { kind: 'url', url: url.href };
  } catch {
    return null;
  }
}
