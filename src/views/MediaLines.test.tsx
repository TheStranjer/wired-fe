/**
 * Tests for the attachment lines of a box (WFE-205, WFE-289): a card window
 * offers the `media` glyph, an IRC-line one `[ 📎 attach ]` (roomy) or `[📎]`
 * (compact), all under the same accessible name; the lines show only once a
 * file is held; the picked files are reported and the input is emptied for the
 * next pick.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { MediaLines } from './MediaLines';
import { uploadingMedia } from '../state/composerMedia';
import { GLYPHS } from '../ui/glyphs';

/** The lines over {@link names}, compact or not; the spy gets the picked files. */
function show(names: readonly string[], compact: boolean, lines = false): () => void {
  const onFiles = vi.fn();
  render(
    <MediaLines
      compact={compact}
      lines={lines}
      items={names.map((name) => uploadingMedia(name, name))}
      onDescribe={vi.fn()}
      onFiles={onFiles}
      onRemove={vi.fn()}
    />,
  );
  return onFiles;
}

describe(MediaLines, () => {
  it.each([false, true])('draws the media glyph in a card window, compact: %j', (compact) => {
    show([], compact);

    const button = screen.getByRole('button', { name: 'Attach media' });

    expect(button.querySelector('path')).toHaveAttribute('d', GLYPHS.media);
    expect(button.textContent).toBe('');
    expect(screen.queryByRole('list', { name: 'Attachments' })).toBeNull();
  });

  it.each([
    [false, '[ 📎 attach ]'],
    [true, '[📎]'],
  ])('reads as text in an IRC-line window, compact: %j', (compact, text) => {
    show([], compact, true);

    expect(screen.getByRole('button', { name: 'Attach media' })).toHaveTextContent(text);
  });

  it('lists the held files in the compact variant', () => {
    show(['cat.png'], true);

    expect(screen.getByRole('list', { name: 'Attachments' })).toHaveTextContent('cat.png');
  });

  it('puts a decorative hourglass before the status of an uploading file', () => {
    show(['cat.png'], false);

    const status = screen.getByText('uploading…');

    expect(status).toHaveAttribute('aria-live', 'polite');
    expect(status.querySelector('svg[aria-hidden="true"] path')).toHaveAttribute(
      'd',
      GLYPHS.hourglass,
    );
  });

  it('reports the picked files', () => {
    const onFiles = show([], true);
    const file = new File(['pixels'], 'cat.png', { type: 'image/png' });
    const input = screen.getByLabelText<HTMLInputElement>('Media files');

    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    fireEvent.change(input);

    expect(onFiles).toHaveBeenCalledWith([file]);
  });
});
