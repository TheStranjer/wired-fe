/**
 * Tests for the Matrix profile of the remote HTML sanitizer: every spec tag
 * kept, other tags dropped, `mx-reply` removed, and links restricted.
 */
import { describe, expect, it } from 'vitest';

import { MATRIX_TAGS } from './matrixHtmlPolicy';
import { only, parse } from './matrixTestKit';
import { sanitizeMatrixHtml } from './sanitizeMatrix';

const EVERY_TAG =
  '<font>f</font><del>d</del><h1>1</h1><h2>2</h2><h3>3</h3><h4>4</h4><h5>5</h5><h6>6</h6>' +
  '<blockquote>q</blockquote><p>p</p><a href="https://example.org/">a</a><ul><li>l</li></ul>' +
  '<ol><li>l</li></ol><sup>s</sup><sub>s</sub><b>b</b><i>i</i><u>u</u><strong>s</strong>' +
  '<em>e</em><s>s</s><code>c</code><hr><br><div>d</div><pre>p</pre><span>s</span>' +
  '<table><caption>c</caption><thead><tr><th>h</th></tr></thead><tbody><tr><td>d</td></tr>' +
  '</tbody></table><details><summary>s</summary>d</details><img src="mxc://example.org/id">';

describe('the Matrix profile: tags', () => {
  it.each(MATRIX_TAGS)('keeps the %s tag', (tag) => {
    expect(parse(EVERY_TAG).querySelector(tag)).not.toBeNull();
  });

  it('drops tags outside the spec but keeps their text', () => {
    expect(
      sanitizeMatrixHtml('<p>a<marquee>m</marquee><iframe>i</iframe><small>c</small></p>'),
    ).toBe('<p>amc</p>');
  });

  it('removes a script, a style and an embed with their content', () => {
    expect(sanitizeMatrixHtml('a<script>x()</script><style>p{}</style><embed src="x">b')).toBe(
      'ab',
    );
  });

  it('removes mx-reply with its content', () => {
    const reply =
      '<mx-reply><blockquote><a href="https://matrix.to/#/!r:x/$e">In reply to</a> <b>@a:x</b>' +
      '<br>quoted</blockquote></mx-reply>answer';

    expect(sanitizeMatrixHtml(reply)).toBe('answer');
  });
});

describe('the Matrix profile: links', () => {
  it.each([
    'https://example.org/page',
    'http://example.org/page',
    'mailto:lain@example.org',
    'matrix:r/room:example.org',
    'https://matrix.to/#/@lain:example.org',
  ])('keeps a link to %s and makes it open safely', (href) => {
    const link = only(`<a href="${href}">x</a>`, 'a');

    expect(link).toHaveAttribute('href', href);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'nofollow noopener noreferrer');
  });

  it.each([
    'javascript:alert(1)',
    ' JaVaScRiPt:alert(1)',
    'java&#x0A;script:alert(1)',
    'data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==',
    'vbscript:x',
    'ftp://example.org/file',
    'mxc://example.org/id',
    '/relative',
    'not a url',
  ])('drops the href %s but keeps the text', (href) => {
    expect(sanitizeMatrixHtml(`<a href="${href}">x</a>`)).toBe('<a>x</a>');
  });

  it('drops name, id and a chosen target from a link', () => {
    const link = only('<a href="https://example.org/" name="n" id="i" target="_self">x</a>', 'a');

    expect(link).not.toHaveAttribute('name');
    expect(link).not.toHaveAttribute('id');
    expect(link).toHaveAttribute('target', '_blank');
  });
});
