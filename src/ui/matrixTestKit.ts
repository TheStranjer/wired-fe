/**
 * Helpers of the Matrix sanitizer tests: sanitize a body and look at the
 * elements it left.
 */
import { sanitizeMatrixHtml } from './sanitizeMatrix';

/** Parses sanitized output (already safe) so the tests can look at elements. */
export function parse(html: string): HTMLElement {
  const root = document.createElement('div');
  root.innerHTML = sanitizeMatrixHtml(html);
  return root;
}

/** The one element matching `selector` in the sanitized `html`. */
export function only(html: string, selector: string): Element {
  const found = parse(html).querySelector(selector);
  if (found === null) {
    throw new Error(`no ${selector} in the output`);
  }
  return found;
}
