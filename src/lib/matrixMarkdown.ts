/**
 * The tiny, safe Markdown subset Matrix messages carry as `formatted_body`
 * (WFE-371): `` `code` ``, `[text](https://link)`, `**bold**` and `__bold__`,
 * `*italic*` and `_italic_`, and line breaks. Everything else, including any
 * HTML the writer typed, is escaped, and a link must be `http:`, `https:` or
 * `mailto:`, so the result holds only the tags written here. Pure; nothing
 * here renders.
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

/** `[label](url)` as one capture; the label is read for the rules after it, the url must be a safe scheme. */
const LINK: Rule = {
  pattern: /(\[[^\]\n]+\]\((?:https?:\/\/|mailto:)[^\s()]+\))/iu,
  render: (inner, rest) => {
    const split = inner.indexOf('](');
    const label = inner.slice(1, split);
    const url = inner.slice(split + 2, -1);
    return `<a href="${escapeHtml(url)}">${apply(label, rest)}</a>`;
  },
};

/**
 * The constructs, strongest first. Text a rule matches is not read by the
 * rules before it, so a code span keeps its stars and a link keeps its
 * underscores. Emphasis does not start or end at whitespace, and `_` does not
 * start or end inside a word (`snake_case` stays text).
 */
const RULES: readonly Rule[] = [
  { pattern: /`([^`\n]+)`/u, render: (inner) => `<code>${escapeHtml(inner)}</code>` },
  LINK,
  wrapping(/\*\*(?!\s)(.+?)(?<!\s)\*\*/u, 'strong'),
  wrapping(/(?<!\w)__(?!\s)(.+?)(?<!\s)__(?!\w)/u, 'strong'),
  wrapping(/\*(?!\s)([^*\n]+?)(?<!\s)\*/u, 'em'),
  wrapping(/(?<!\w)_(?!\s)([^_\n]+?)(?<!\s)_(?!\w)/u, 'em'),
];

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
 * stays plain and is sent without a `formatted_body`. Line breaks become
 * `<br>`.
 */
export function markdownToHtml(text: string): string | null {
  if (!RULES.some((rule) => rule.pattern.test(text))) {
    return null;
  }
  return apply(text, RULES).replaceAll('\n', '<br>');
}
