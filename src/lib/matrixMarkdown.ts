/**
 * The tiny, safe Markdown subset Matrix messages carry as `formatted_body`
 * (WFE-371): `` `code` ``, `[text](https://link)`, `**bold**` and `__bold__`,
 * `*italic*` and `_italic_`, and line breaks. Everything else, including any
 * HTML the writer typed, is escaped, and a link must be `http:`, `https:` or
 * `mailto:`, so the result holds only the tags written here. A bare
 * `http://`, `https://` or `mailto:` address in the text becomes a link too,
 * without its trailing punctuation and never inside code, so a message with
 * formatting stays clickable (WFE-416). Pure; nothing here renders.
 */

import { escapeHtml } from './escapeHtml';

/** One construct: the pattern whose one capture group is its inner text, and how that becomes HTML. */
type Rule = {
  readonly pattern: RegExp;
  /** The HTML of the inner text; {@link rest} are the rules that may still apply inside it. */
  readonly render: (inner: string, rest: readonly Rule[]) => string;
};

/** A rule that wraps its inner text, itself read for the {@link rest} of the rules, in {@link tag}. */
function wrapping(pattern: RegExp, tag: string): Rule {
  return {
    pattern,
    render: (inner, rest) => `<${tag}>${apply(inner, rest)}</${tag}>`,
  };
}

/**
 * A bare `http://`, `https://` or `mailto:` address as one capture. It ends on a
 * character that is not sentence punctuation (`. , ; : ! ? ' " * _ ] }`), and
 * a `)` ends it only when a `(` inside it opened one, so `(see https://a.example)`
 * leaves the bracket out and `https://a.example/a_(b)` keeps its own.
 */
const AUTOLINK: Rule = {
  pattern:
    /(?<!\w)((?:https?:\/\/|mailto:)(?:[^\s<>()]|\([^\s<>()]*\))*(?:[^\s<>()'".,;:!?*_\]}]|\([^\s<>()]*\)))/iu,
  render: (inner) => `<a href="${escapeHtml(inner)}">${escapeHtml(inner)}</a>`,
};

/** `[label](url)` as one capture; the label is read for the rules after it (bar a bare address, which would nest links), the url must be a safe scheme. */
const LINK: Rule = {
  pattern: /(\[[^\]\n]+\]\((?:https?:\/\/|mailto:)[^\s()]+\))/iu,
  render: (inner, rest) => {
    const split = inner.indexOf('](');
    const label = inner.slice(1, split);
    const url = inner.slice(split + 2, -1);
    const inside = rest.filter((rule) => rule !== AUTOLINK);
    return `<a href="${escapeHtml(url)}">${apply(label, inside)}</a>`;
  },
};

/**
 * The Markdown constructs, strongest first. Text a rule matches is not read by the
 * rules before it, so a code span keeps its stars and a link keeps its
 * underscores. Emphasis does not start or end at whitespace, and `_` does not
 * start or end inside a word (`snake_case` stays text).
 */
const FORMATTING: readonly Rule[] = [
  { pattern: /`([^`\n]+)`/u, render: (inner) => `<code>${escapeHtml(inner)}</code>` },
  LINK,
  wrapping(/\*\*(?!\s)(.+?)(?<!\s)\*\*/u, 'strong'),
  wrapping(/(?<!\w)__(?!\s)(.+?)(?<!\s)__(?!\w)/u, 'strong'),
  wrapping(/\*(?!\s)([^*\n]+?)(?<!\s)\*/u, 'em'),
  wrapping(/(?<!\w)_(?!\s)([^_\n]+?)(?<!\s)_(?!\w)/u, 'em'),
];

/** Every rule: the Markdown, then the bare addresses left in the text it did not take. */
const RULES: readonly Rule[] = [...FORMATTING, AUTOLINK];

/** The HTML of {@link text}: what {@link rules} match rendered, everything else escaped. */
function apply(text: string, rules: readonly Rule[]): string {
  const [rule, ...rest] = rules;
  if (rule === undefined) {
    return escapeHtml(text);
  }
  return text
    .split(rule.pattern)
    .map((part, index) => (index % 2 === 0 ? apply(part, rest) : rule.render(part, rest)))
    .join('');
}

/**
 * The HTML for {@link text}, or null when it holds no Markdown: plain text
 * stays plain, a bare address included, and is sent without a
 * `formatted_body`. Line breaks become
 * `<br>`.
 */
export function markdownToHtml(text: string): string | null {
  if (!FORMATTING.some((rule) => rule.pattern.test(text))) {
    return null;
  }
  return apply(text, RULES).replaceAll('\n', '<br>');
}
