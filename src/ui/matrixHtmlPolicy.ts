/**
 * What Matrix `org.matrix.custom.html` may keep (client-server spec, `m.room.message`
 * msgtype `m.text`): the allowed tags and, per tag, the attributes with a rule
 * that checks or normalises each value. The sanitizer in `sanitizeMatrix.ts`
 * applies it; nothing here touches the DOM.
 *
 * Colour is deliberately not kept. The spec's `data-mx-color`, `data-mx-bg-color`
 * and `font color` let a sender pick any colour, but the theme is
 * pseudomonochrome (decision 16) and its contrast rules (decision 11) assume
 * text and background come only from the theme tokens: a sender's colour could
 * hide text or fake the accent. So `font` and `span` stay as tags and lose
 * their colour attributes. The spec calls colour a hint a client may ignore.
 */

/** Checks one attribute value: the value to keep (maybe normalised), or null to drop it. */
type AttributeRule = (value: string) => string | null;

/** The elements of the spec's HTML subset; every other element is removed. */
export const MATRIX_TAGS: readonly string[] = [
  'font',
  'del',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'blockquote',
  'p',
  'a',
  'ul',
  'ol',
  'sup',
  'sub',
  'li',
  'b',
  'i',
  'u',
  'strong',
  'em',
  's',
  'code',
  'hr',
  'br',
  'div',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'caption',
  'pre',
  'span',
  'img',
  'details',
  'summary',
];

/** The schemes a link may use; `https://matrix.to/` links are plain `https:`. */
const LINK_SCHEMES: readonly string[] = ['https:', 'http:', 'mailto:', 'matrix:'];

/** An `mxc://server/mediaId` content URI. */
const MXC_URI = /^mxc:\/\/[^\s/?#]+\/[^\s/?#]+$/u;

/** The `language-*` class the spec lets `code` carry. */
const LANGUAGE_CLASS = /^language-[\w+#.-]+$/u;

/** Digits only: an image size or list start. */
const DIGITS = /^\d{1,6}$/u;

/** A link target with an allowed scheme, else null. */
function linkHref(value: string): string | null {
  try {
    return LINK_SCHEMES.includes(new URL(value).protocol) ? value : null;
  } catch {
    return null;
  }
}

/** An `mxc://` URI, else null. */
function mxcUri(value: string): string | null {
  return MXC_URI.test(value) ? value : null;
}

/** A plain run of digits, else null. */
function digits(value: string): string | null {
  return DIGITS.test(value) ? value : null;
}

/** A `language-*` class, else null. */
function languageClass(value: string): string | null {
  return LANGUAGE_CLASS.test(value) ? value : null;
}

/** Any text: the value is only ever shown as an attribute, never run. */
function anyText(value: string): string {
  return value;
}

/** The attribute rules of each element; an element or attribute not listed here keeps nothing. */
export const MATRIX_ATTRIBUTE_RULES: Readonly<
  Record<string, Readonly<Record<string, AttributeRule>>>
> = {
  a: { href: linkHref },
  ol: { start: digits },
  code: { class: languageClass },
  span: { 'data-mx-spoiler': anyText, 'data-mx-maths': anyText },
  div: { 'data-mx-maths': anyText },
  img: { src: mxcUri, width: digits, height: digits, alt: anyText, title: anyText },
};

/** Every attribute name some element may keep (what DOMPurify is told to let through). */
export const MATRIX_ATTRIBUTE_NAMES: readonly string[] = [
  ...new Set(Object.values(MATRIX_ATTRIBUTE_RULES).flatMap((rules) => Object.keys(rules))),
];
