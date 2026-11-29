/**
 * Tests for the Matrix sanitizer's image placeholders, attribute rules and
 * spoilers, and that the fediverse profile is untouched by them.
 */
import { describe, expect, it } from 'vitest';

import { only } from './matrixTestKit';
import { sanitizeRemoteHtml } from './sanitize';
import { sanitizeMatrixHtml } from './sanitizeMatrix';

describe('the Matrix profile: images', () => {
  it('turns an mxc image into a placeholder with no src', () => {
    const image = only(
      '<img src="mxc://example.org/abc" alt="cat" title="a cat" width="32" height="x">',
      'img',
    );

    expect(image).toHaveAttribute('data-mxc', 'mxc://example.org/abc');
    expect(image).not.toHaveAttribute('src');
    expect(image).toHaveAttribute('alt', 'cat');
    expect(image).toHaveAttribute('title', 'a cat');
  });

  it('keeps a numeric image size and drops a bad one', () => {
    const image = only('<img src="mxc://example.org/abc" width="32" height="x">', 'img');

    expect(image).toHaveAttribute('width', '32');
    expect(image).not.toHaveAttribute('height');
  });

  it.each([
    '<img src="https://example.org/x.png">',
    '<img src="http://example.org/x.png">',
    '<img src="data:image/png;base64,AAAA">',
    '<img src="javascript:alert(1)">',
    '<img src="mxc://no-media-id">',
    '<img src="mxc://example.org/a/b">',
    '<img alt="no source">',
  ])('removes %s', (html) => {
    expect(sanitizeMatrixHtml(html)).toBe('');
  });

  it('drops srcset and event handlers from an mxc image', () => {
    const image = only(
      '<img src="mxc://example.org/a" srcset="https://evil.example/x 1x" onerror="x()">',
      'img',
    );

    expect(image).not.toHaveAttribute('srcset');
    expect(image).not.toHaveAttribute('onerror');
  });
});

describe('the Matrix profile: attributes', () => {
  it('drops colour: data-mx-color, data-mx-bg-color, font color and style', () => {
    const html =
      '<font color="#f00" data-mx-color="#f00" data-mx-bg-color="#00f">c</font>' +
      '<span data-mx-color="red" data-mx-bg-color="blue" style="color:red">s</span>';

    expect(sanitizeMatrixHtml(html)).toBe('<font>c</font><span>s</span>');
  });

  it('keeps a code language class and nothing else in class', () => {
    expect(only('<code class="language-rust">x</code>', 'code')).toHaveAttribute(
      'class',
      'language-rust',
    );
    expect(only('<code class="language-rust evil">x</code>', 'code')).not.toHaveAttribute('class');
    expect(only('<p class="language-rust">x</p>', 'p')).not.toHaveAttribute('class');
  });

  it('keeps a numeric list start and drops the rest', () => {
    expect(only('<ol start="3"><li>x</li></ol>', 'ol')).toHaveAttribute('start', '3');
    expect(only('<ol start="x"><li>x</li></ol>', 'ol')).not.toHaveAttribute('start');
  });

  it('keeps data-mx-maths on span and div only', () => {
    expect(only('<span data-mx-maths="x^2">x</span>', 'span')).toHaveAttribute(
      'data-mx-maths',
      'x^2',
    );
    expect(only('<div data-mx-maths="x^2">x</div>', 'div')).toHaveAttribute('data-mx-maths', 'x^2');
    expect(only('<p data-mx-maths="x^2">x</p>', 'p')).not.toHaveAttribute('data-mx-maths');
  });
});

describe('the Matrix profile: spoilers', () => {
  it('makes a spoiler span a collapsed button and keeps its reason', () => {
    const spoiler = only('<span data-mx-spoiler="movie">secret</span>', 'span');

    expect(spoiler).toHaveAttribute('data-mx-spoiler', 'movie');
    expect(spoiler).toHaveAttribute('role', 'button');
    expect(spoiler).toHaveAttribute('tabindex', '0');
    expect(spoiler).toHaveAttribute('aria-expanded', 'false');
    expect(spoiler).toHaveTextContent('secret');
  });

  it('treats a spoiler without a reason as a spoiler too', () => {
    expect(only('<span data-mx-spoiler>secret</span>', 'span')).toHaveAttribute('role', 'button');
  });

  it('does not let a sender fake the reveal state or the button role', () => {
    const span = only('<span data-revealed="true" role="button" tabindex="0">x</span>', 'span');

    expect(span.getAttributeNames()).toStrictEqual([]);
  });
});

describe('the fediverse profile next to it', () => {
  it('is not changed by the Matrix hooks', () => {
    expect(sanitizeRemoteHtml('<img src="mxc://a/b"><h1>x</h1>')).toBe('x');
    expect(sanitizeRemoteHtml('<a href="matrix:r/room:example.org">x</a>')).toBe('<a>x</a>');
  });
});
