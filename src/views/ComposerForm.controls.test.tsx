/**
 * Tests for the composer's controls (decision 20): a card window's send,
 * content-warning and poll glyphs and their states, and the text controls an
 * IRC-line window keeps.
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ComposerForm, type ComposerFormProps } from './ComposerForm';
import { DEFAULT_POLL_LIMITS } from '../capabilities/capabilities';
import { AppStateProvider } from '../state/StateContext';
import { GLYPHS } from '../ui/glyphs';

/** Renders the full form over a short draft; the Schedule control reads the app state. */
function show(overrides: Partial<ComposerFormProps> = {}): void {
  render(
    <AppStateProvider>
      <ComposerForm
        allowLocal={false}
        error={null}
        fields={{ text: 'hi', spoiler: '', visibility: 'public' }}
        maxCharacters={500}
        onChange={vi.fn()}
        onSend={vi.fn()}
        pollLimits={DEFAULT_POLL_LIMITS}
        sending={false}
        {...overrides}
      />
    </AppStateProvider>,
  );
}

/** The path the button named {@link name} draws. */
function drawn(name: string): string | null | undefined {
  return screen.getByRole('button', { name }).querySelector('path')?.getAttribute('d');
}

/** The mark before the content-warning line. */
function warningMark(): Element | null | undefined {
  return screen.getByRole('textbox', { name: 'Content warning' }).parentElement?.firstElementChild;
}

describe('the composer in a card window', () => {
  it('draws send beside its word, not busy', () => {
    show();

    const send = screen.getByRole('button', { name: 'send' });

    expect(drawn('send')).toBe(GLYPHS.send);
    expect(send).toHaveTextContent('send');
    expect(send).not.toHaveAttribute('aria-busy');
    expect(send).toBeEnabled();
  });

  it('draws the hourglass and is busy while sending', () => {
    show({ sending: true });

    const send = screen.getByRole('button', { name: 'send' });

    expect(drawn('send')).toBe(GLYPHS.hourglass);
    expect(send).toHaveAttribute('aria-busy', 'true');
    expect(send).toBeDisabled();
  });

  it('keeps send disabled while there is nothing to send', () => {
    show({ fields: { text: '', spoiler: '', visibility: 'public' } });

    expect(screen.getByRole('button', { name: 'send' })).toBeDisabled();
  });

  it('draws the poll glyph under the toggle’s name', () => {
    show();

    expect(drawn('[ ☰ poll ]')).toBe(GLYPHS.poll);
    expect(screen.getByRole('button', { name: '[ ☰ poll ]' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it.each([
    ['', 'false'],
    ['spoilers', 'true'],
  ])('marks a warning line holding %j as on: %s', (spoiler, on) => {
    show({ fields: { text: 'hi', spoiler, visibility: 'public' } });

    expect(warningMark()).toHaveAttribute('data-on', on);
    expect(warningMark()?.querySelector('path')).toHaveAttribute('d', GLYPHS.contentWarning);
  });
});

describe('the composer in an IRC-line window', () => {
  it('keeps text controls and the select, with no glyph on them', () => {
    show({ lines: true });

    expect(screen.getByRole('button', { name: '[ send ]' })).toBeEnabled();
    expect(screen.getByRole('button', { name: '[ ☰ poll ]' })).toHaveTextContent('[ ☰ poll ]');
    expect(screen.getByRole('combobox', { name: 'Visibility' })).toBeInTheDocument();
    expect(warningMark()?.querySelector('path')).toBeFalsy();
  });

  it('reads schedule once a time is set', () => {
    show({
      lines: true,
      schedulable: true,
      fields: { text: 'hi', spoiler: '', visibility: 'public', scheduleAt: '2026-12-05T10:00' },
    });

    expect(screen.getByRole('button', { name: '[ schedule ]' })).toBeInTheDocument();
  });
});
