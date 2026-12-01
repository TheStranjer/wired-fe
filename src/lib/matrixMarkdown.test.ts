/**
 * Tests for the Matrix Markdown subset (WFE-371): each construct, nesting, the
 * escaping of everything else, links limited to safe schemes, line breaks, and
 * plain text coming back as null, and bare addresses linked (WFE-416).
 */
import { describe, expect, it } from 'vitest';

import { markdownToHtml } from './matrixMarkdown';

describe(markdownToHtml, () => {
  it('is null for plain text, line breaks and stray markup characters', () => {
    expect(markdownToHtml('hello there')).toBeNull();
    expect(markdownToHtml('one\ntwo')).toBeNull();
    expect(markdownToHtml('2 * 3 * 4 and snake_case_name <b>')).toBeNull();
  });

  it('renders bold with stars or underscores', () => {
    expect(markdownToHtml('a **b** c')).toBe('a <strong>b</strong> c');
    expect(markdownToHtml('a __b__ c')).toBe('a <strong>b</strong> c');
  });

  it('renders italic with a star or an underscore', () => {
    expect(markdownToHtml('a *b* c')).toBe('a <em>b</em> c');
    expect(markdownToHtml('a _b_ c')).toBe('a <em>b</em> c');
  });

  it('renders code and leaves its Markdown and markup as text', () => {
    expect(markdownToHtml('run `a *b* <i>` now')).toBe('run <code>a *b* &lt;i&gt;</code> now');
  });

  it('renders a link whose label may hold emphasis', () => {
    expect(markdownToHtml('[the **wired**](https://wired.example/a_b_c?x=1&y=2)')).toBe(
      '<a href="https://wired.example/a_b_c?x=1&amp;y=2">the <strong>wired</strong></a>',
    );
    expect(markdownToHtml('[me](mailto:lain@wired.example)')).toBe(
      '<a href="mailto:lain@wired.example">me</a>',
    );
  });

  it('leaves a link with an unsafe scheme as escaped text beside the Markdown that is there', () => {
    expect(markdownToHtml('**x** [y](javascript:alert(1))')).toBe(
      '<strong>x</strong> [y](javascript:alert(1))',
    );
  });

  it('nests italic inside bold', () => {
    expect(markdownToHtml('**a *b* c**')).toBe('<strong>a <em>b</em> c</strong>');
  });

  it('escapes the HTML the writer typed, in text, emphasis and link labels', () => {
    expect(markdownToHtml('<script>x</script> **<b>"hi"</b>** [<i>](https://a.example)')).toBe(
      '&lt;script&gt;x&lt;/script&gt; <strong>&lt;b&gt;&quot;hi&quot;&lt;/b&gt;</strong> <a href="https://a.example">&lt;i&gt;</a>',
    );
  });

  it('turns line breaks into br once the text has Markdown', () => {
    expect(markdownToHtml('**a**\nb\nc')).toBe('<strong>a</strong><br>b<br>c');
  });

  it('links a bare address beside other formatting', () => {
    expect(markdownToHtml('**bold** and _italic_ and `code` https://example.org')).toBe(
      '<strong>bold</strong> and <em>italic</em> and <code>code</code> <a href="https://example.org">https://example.org</a>',
    );
  });

  it('leaves a bare address alone when the text has no other Markdown', () => {
    expect(markdownToHtml('see https://example.org and mailto:lain@wired.example')).toBeNull();
  });

  it('links a bare http address, a mailto address and one inside emphasis', () => {
    expect(markdownToHtml('**see http://a.example/x?q=1&r=2 or mailto:lain@wired.example**')).toBe(
      '<strong>see <a href="http://a.example/x?q=1&amp;r=2">http://a.example/x?q=1&amp;r=2</a> or <a href="mailto:lain@wired.example">mailto:lain@wired.example</a></strong>',
    );
  });

  it('does not link an address inside code', () => {
    expect(markdownToHtml('**x** `https://example.org/a`')).toBe(
      '<strong>x</strong> <code>https://example.org/a</code>',
    );
  });

  it('keeps trailing punctuation and an unopened bracket outside the link', () => {
    expect(markdownToHtml('**x** (https://a.example/p), https://b.example!?')).toBe(
      '<strong>x</strong> (<a href="https://a.example/p">https://a.example/p</a>), <a href="https://b.example">https://b.example</a>!?',
    );
  });

  it('keeps a bracket pair that belongs to the address', () => {
    expect(markdownToHtml('**x** https://a.example/w_(b).')).toBe(
      '<strong>x</strong> <a href="https://a.example/w_(b)">https://a.example/w_(b)</a>.',
    );
  });

  it('does not link inside a word, and does not nest a link in a link label', () => {
    expect(markdownToHtml('**x** nothttps://a.example')).toBe(
      '<strong>x</strong> nothttps://a.example',
    );
    expect(markdownToHtml('[https://a.example](https://b.example)')).toBe(
      '<a href="https://b.example">https://a.example</a>',
    );
  });
});
