/**
 * The Matrix profile of the one remote-HTML sanitizer (AGENTS.md Security,
 * decision 10): `org.matrix.custom.html` bodies from arbitrary homeservers,
 * reduced to the spec's HTML subset in `matrixHtmlPolicy.ts`. {@link RemoteHtml}
 * is still the only component that renders the result.
 *
 * Beyond the tag and attribute rules: `<mx-reply>` goes with its content;
 * `a href` keeps only http(s), mailto and matrix links and every surviving
 * link opens safely; `img` keeps only an `mxc://` source, moved to a
 * `data-mxc` attribute (loading authenticated media is another module's job,
 * so nothing remote can load here) and any other image is removed; a
 * `data-mx-spoiler` span becomes a button-like element that
 * `spoilerReveal.ts` opens on click. DOMPurify runs on its own `window`
 * instance so these hooks stay separate from the fediverse profile's.
 */

import createDOMPurify from 'dompurify';
import type { Config } from 'dompurify';

import { MATRIX_ATTRIBUTE_NAMES, MATRIX_ATTRIBUTE_RULES, MATRIX_TAGS } from './matrixHtmlPolicy';

/**
 * Elements removed together with their content, on top of DOMPurify's own
 * list: the reply fallback quotes the replied-to message, which the line
 * already shows as a reply.
 */
const FORBIDDEN_CONTENTS: readonly string[] = ['mx-reply', 'embed', 'object'];

/** The attribute that stands in for an image's `mxc://` source. */
const MXC_ATTRIBUTE = 'data-mxc';

/** The spoiler marker the spec puts on a `span`. */
const SPOILER_ATTRIBUTE = 'data-mx-spoiler';

/** The `rel` of every surviving link: no credit, no opener, no referrer. */
const LINK_REL = 'nofollow noopener noreferrer';

/**
 * What DOMPurify's own value check lets through: the schemes the profile keeps
 * (`mxc:` for the image placeholder), and, as in DOMPurify's default pattern,
 * any value that is not a scheme at all (a width, a list start). The attribute
 * rules in the policy then judge `href` and `src` by their own, stricter lists.
 */
const URI_PATTERN = /^(?:(?:https?|mailto|matrix|mxc):|[^a-z]|[a-z+.-]+(?:[^a-z+.:-]|$))/iu;

/** The DOMPurify configuration: allowlists only, and the schemes its URL check lets by. */
const MATRIX_CONFIG: Config = {
  ALLOWED_TAGS: [...MATRIX_TAGS],
  ALLOWED_ATTR: [...MATRIX_ATTRIBUTE_NAMES],
  ALLOWED_URI_REGEXP: URI_PATTERN,
  ADD_FORBID_CONTENTS: [...FORBIDDEN_CONTENTS],
};

/** Keeps each attribute its element's rule accepts (normalised) and removes the rest. */
function filterAttributes(element: Element): void {
  const rules = MATRIX_ATTRIBUTE_RULES[element.localName];
  for (const { name, value } of [...element.attributes]) {
    const kept = rules?.[name]?.(value) ?? null;
    if (kept === null) {
      element.removeAttribute(name);
    } else {
      element.setAttribute(name, kept);
    }
  }
}

/** Moves an image's `mxc://` source to the placeholder attribute; removes an image without one. */
function placeholderImage(image: Element): void {
  const source = image.getAttribute('src');
  if (source === null) {
    image.remove();
    return;
  }
  image.removeAttribute('src');
  image.setAttribute(MXC_ATTRIBUTE, source);
}

/** Adds what the surviving element needs: link safety, the spoiler's button semantics, the image placeholder. */
function decorate(element: Element): void {
  if (element.localName === 'img') {
    placeholderImage(element);
  } else if (element.localName === 'a' && element.hasAttribute('href')) {
    element.setAttribute('rel', LINK_REL);
    element.setAttribute('target', '_blank');
  } else if (element.hasAttribute(SPOILER_ATTRIBUTE)) {
    element.setAttribute('role', 'button');
    element.setAttribute('tabindex', '0');
    element.setAttribute('aria-expanded', 'false');
  }
}

/** The attribute policy, run by DOMPurify once it has finished with an element's attributes. */
function applyMatrixPolicy(element: Element): void {
  filterAttributes(element);
  decorate(element);
}

/** Dedicated instance: these hooks are its own, never the global default. */
const purifier = createDOMPurify(window);

purifier.addHook('afterSanitizeAttributes', applyMatrixPolicy);

/**
 * Sanitizes a hostile Matrix HTML body into an HTML string that is safe to
 * render: the spec's tags and attributes only, `mx-reply` gone, safe links,
 * `mxc://` images as `data-mxc` placeholders, spoilers as buttons, no colour.
 */
export function sanitizeMatrixHtml(html: string): string {
  return purifier.sanitize(html, MATRIX_CONFIG);
}
