/**
 * Tests that the media of a Matrix room line sits on its own row inside its own
 * line, under the nick and text and flush left, in both densities and whatever
 * the size of the image (WFE-416).
 */
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { MatrixLineView } from './MatrixLineView';
import styles from './MatrixLineView.module.css';
import { lineMedia, withSession } from './matrixMediaHarness';
import type { MatrixLine } from '../matrix/lines/types';
import type { Density } from '../state/settings';
import { AppStateProvider } from '../state/StateContext';
import { serveMatrixMedia, stubObjectUrls } from '../test/matrixMedia';

/** The stylesheet text of the line view, read raw. */
const SHEET = Object.values(
  import.meta.glob<string>('./MatrixLineView.module.css', {
    query: '?raw',
    import: 'default',
    eager: true,
  }),
).join('');

/** An image line named {@link name} with an image {@link size} pixels square. */
function imageLine(name: string, size: number): MatrixLine {
  return {
    eventId: `$${name}`,
    variant: 'image',
    sender: { userId: '@sue:hs.example', name: 'Sue' },
    ts: Date.UTC(2026, 0, 2, 12, 33),
    isOwn: false,
    pending: false,
    failed: false,
    redacted: false,
    edited: false,
    text: name,
    unsafeHtml: null,
    replyTo: null,
    media: lineMedia('image', {
      url: `mxc://hs.example/${name}`,
      name,
      width: size,
      height: size,
    }),
  };
}

/** Two image lines, a large one then a small one, in {@link density}. */
function show(density: Density): void {
  render(
    <AppStateProvider>
      {withSession(
        [imageLine('photo.jpg', 400), imageLine('blobfox.png', 64)].map((line, index) => (
          <MatrixLineView
            accountKey="k"
            clockFormat="24h"
            density={density}
            key={line.eventId}
            label={`b${String(index + 1)}`}
            line={line}
            onJump={vi.fn()}
            onReact={vi.fn()}
            reply={null}
          />
        )),
      )}
    </AppStateProvider>,
  );
}

describe('the media of a line', () => {
  beforeEach(() => {
    stubObjectUrls();
    serveMatrixMedia();
  });

  it.each(['lines', 'cards'] as const)(
    'sits in its own line on a block row, small or large, in %s density',
    async (density) => {
      show(density);

      const large = await screen.findByRole('button', { name: 'Open photo.jpg at full size' });
      const small = await screen.findByRole('button', { name: 'Open blobfox.png at full size' });

      for (const [button, label] of [
        [large, '[b1]'],
        [small, '[b2]'],
      ] as const) {
        const own = button.closest(density === 'cards' ? 'article' : 'div');

        expect(button.parentElement).toHaveClass(styles['media'] ?? 'media');
        expect(own).toHaveTextContent(label);
        expect(own?.querySelectorAll('button')).toHaveLength(1);
      }
    },
  );

  it('is a left-aligned block in the stylesheet, never floated or flexed to the end', () => {
    const rule = /\.media \{([^}]*)\}/u.exec(SHEET)?.[1] ?? '';

    expect(rule).toContain('display: block');
    expect(rule).toContain('text-align: left');
    expect(rule).not.toMatch(/justify|margin-left|float: (?:left|right)/u);
  });
});
