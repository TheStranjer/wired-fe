/**
 * Tests for the click handler of the links in a Matrix message (WFE-387): an
 * event that did not land on an element, such as one on a bare text node, has
 * no link to offer; the clicks that land on links are tested through
 * MatrixLineText.
 */
import type { MouseEvent } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { matrixLinkClick } from './matrixLinkClick';
import type { MatrixLinkOpener } from './MatrixLinkContext';

describe(matrixLinkClick, () => {
  it('offers nothing for an event whose target is no element', () => {
    const open = vi.fn<MatrixLinkOpener>().mockReturnValue(true);
    const preventDefault = vi.fn<() => void>();
    const event = {
      target: document.createTextNode('present day'),
      button: 0,
      preventDefault,
    } as unknown as MouseEvent<HTMLElement>;

    matrixLinkClick(open)(event);

    expect(open).not.toHaveBeenCalled();
    expect(preventDefault).not.toHaveBeenCalled();
  });
});
