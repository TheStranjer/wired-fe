/**
 * The attack corpus for the Matrix sanitizer: hostile bodies must come out
 * with only spec tags, only known attributes and no `javascript:` value.
 */
import { describe, expect, it } from 'vitest';

import { MATRIX_ATTRIBUTE_NAMES, MATRIX_TAGS } from './matrixHtmlPolicy';
import { parse } from './matrixTestKit';

/** Hostile bodies from the usual XSS and mutation-XSS lists. */
const ATTACKS: readonly string[] = [
  '<script>alert(1)</script>',
  '<SCRIPT SRC=https://evil.example/x.js></SCRIPT>',
  '<img src=x onerror=alert(1)>',
  '<img src="mxc://a/b" onerror="alert(1)" onload="alert(2)">',
  '<a href="javascript:alert(1)" onclick="alert(2)">x</a>',
  '<a href="&#106;avascript:alert(1)">x</a>',
  '<a href="data:text/html,<script>alert(1)</script>">x</a>',
  '<svg onload=alert(1)><circle/></svg>',
  '<svg><script>alert(1)</script></svg>',
  '<math><mtext><table><mglyph><style><img src=x onerror=alert(1)>',
  '<iframe src="https://evil.example"></iframe>',
  '<iframe srcdoc="<script>alert(1)</script>"></iframe>',
  '<p onclick="alert(1)" style="background:url(javascript:alert(1))">x</p>',
  '<div data-mx-maths="x" onmouseover="alert(1)">x</div>',
  '<span data-mx-spoiler onclick="alert(1)" role="link" onfocus="alert(2)">x</span>',
  '<object data="https://evil.example/x"></object><embed src="https://evil.example/x">',
  '<form action="https://evil.example"><input name=x autofocus onfocus=alert(1)></form>',
  '<base href="https://evil.example/"><link rel="stylesheet" href="https://evil.example/x.css">',
  '<style>*{display:none}</style><p style="position:fixed;inset:0">x</p>',
  '<noscript><p title="</noscript><img src=x onerror=alert(1)>">x</p></noscript>',
  '<img srcset="https://evil.example/x 1x" src="mxc://a/b">',
  '<a id="__proto__" name="cookie">x</a><img name="body" id="x">',
  '<details open ontoggle=alert(1)><summary>x</summary></details>',
  '<table background="javascript:alert(1)"><tr><td background="javascript:alert(2)">x</td></tr></table>',
  '<<script>alert(1)//<</script>',
  '<meta http-equiv="refresh" content="0;url=https://evil.example">',
];

/** The attributes the sanitizer itself adds on top of the allowed ones. */
const ADDED_ATTRIBUTES: readonly string[] = [
  'data-mxc',
  'rel',
  'target',
  'role',
  'tabindex',
  'aria-expanded',
];

describe('the Matrix profile: attack corpus', () => {
  it.each(ATTACKS)('leaves nothing active in %s', (attack) => {
    const elements = [...parse(attack).querySelectorAll('*')];
    const attributes = elements.flatMap((element) => [...element.attributes]);
    const known = [...MATRIX_ATTRIBUTE_NAMES, ...ADDED_ATTRIBUTES];

    expect(
      elements.map((element) => element.localName).filter((tag) => !MATRIX_TAGS.includes(tag)),
    ).toStrictEqual([]);
    expect(
      attributes.map((attribute) => attribute.name).filter((name) => !known.includes(name)),
    ).toStrictEqual([]);
    expect(
      attributes.filter((attribute) => attribute.value.toLowerCase().includes('javascript:')),
    ).toStrictEqual([]);
  });
});
