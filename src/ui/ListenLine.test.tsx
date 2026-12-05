/**
 * Tests for the listen line (decision 23): all parts, each part missing, the
 * link, an address that may not be a link, and a blank title.
 */
import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ListenLine, type ListenView } from './ListenLine';

/** The moment the page is at. */
const NOW = new Date('2026-12-05T14:00:00.000Z');

const FULL: ListenView = {
  title: 'Duvet',
  artist: 'bôa',
  album: 'Twilight',
  lengthMs: 252_000,
  externalLink: null,
  source: null,
  createdAt: '2026-12-05T11:00:00.000Z',
};

/** The text of the line {@link listen} draws. */
function drawn(listen: Partial<ListenView>, showSource?: boolean): string {
  const { container } = render(
    <ListenLine
      clockFormat="24h"
      listen={{ ...FULL, ...listen }}
      {...(showSource === undefined ? {} : { showSource })}
    />,
  );
  return container.textContent;
}

describe(ListenLine, () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    ['everything', {}, '♪ bôa — Duvet (Twilight) · 4:12 · 3h'],
    ['no artist', { artist: null }, '♪ Duvet (Twilight) · 4:12 · 3h'],
    ['a blank artist', { artist: '' }, '♪ Duvet (Twilight) · 4:12 · 3h'],
    ['no album', { album: null }, '♪ bôa — Duvet · 4:12 · 3h'],
    ['a blank album', { album: '' }, '♪ bôa — Duvet · 4:12 · 3h'],
    ['no length', { lengthMs: null }, '♪ bôa — Duvet (Twilight) · 3h'],
    ['a blank title', { title: ' ' }, '♪ bôa — (untitled) (Twilight) · 4:12 · 3h'],
  ])('reads in full with %s', (_name, listen, text) => {
    expect(drawn(listen)).toBe(text);
  });

  it('names the app before the age when asked to', () => {
    expect(drawn({ source: 'Spotify' }, true)).toBe(
      '♪ bôa — Duvet (Twilight) · 4:12 · via Spotify · 3h',
    );
  });

  it.each([
    ['not asked', 'Spotify', undefined],
    ['told not to', 'Spotify', false],
    ['there is none', null, true],
  ])('names no app when %s', (_name, source, showSource) => {
    expect(drawn({ source }, showSource)).toBe('♪ bôa — Duvet (Twilight) · 4:12 · 3h');
  });

  it('links the title to an http(s) address, in a new tab', () => {
    drawn({ externalLink: 'https://music.example/duvet' });

    const link = screen.getByRole('link', { name: 'Duvet' });

    expect(link).toHaveAttribute('href', 'https://music.example/duvet');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('leaves any other address as plain text', () => {
    const text = drawn({ externalLink: 'javascript:alert(1)' });

    expect(screen.queryByRole('link')).toBeNull();
    expect(text).toContain('Duvet');
  });
});
