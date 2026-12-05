/** Tests for the listen line of a card (WFE-444, decision 23). */
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CardListenLine, type CardListenLineProps } from './CardListenLine';

const NOW = new Date('2026-12-05T12:00:00.000Z');
const SPOKEN = 'Listening to Roygbiv by Boards of Canada, 12 minutes ago';

const LISTEN: CardListenLineProps['listen'] = {
  title: 'Roygbiv',
  artist: 'Boards of Canada',
  externalLink: null,
  createdAt: '2026-12-05T11:48:00.000Z',
};

function show(listen: Partial<CardListenLineProps['listen']> = {}, maxAgeMs = 3_600_000) {
  return render(
    <CardListenLine clockFormat="24h" listen={{ ...LISTEN, ...listen }} maxAgeMs={maxAgeMs} />,
  );
}

describe(CardListenLine, () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('reads artist, title and age, with the sentence for screen readers', () => {
    const { container } = show();

    expect(container).toHaveTextContent('Boards of Canada — Roygbiv·12m');
    expect(screen.getByText(SPOKEN)).toBeInTheDocument();
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByRole('link')).toBeNull();
  });

  it.each([null, '  '])('leaves out the artist %j', (artist) => {
    const { container } = show({ artist });

    expect(container).not.toHaveTextContent('—');
    expect(container).toHaveTextContent('Roygbiv·12m');
    expect(screen.getByText('Listening to Roygbiv, 12 minutes ago')).toBeInTheDocument();
  });

  it('shows nothing for a blank title', () => {
    const { container } = show({ title: ' ' });

    expect(container).toBeEmptyDOMElement();
  });

  it('goes away once past the max age', () => {
    const { container } = show({}, 12 * 60_000);

    expect(container).toHaveTextContent('Roygbiv');

    act(() => {
      vi.advanceTimersByTime(15_000);
    });

    expect(container).toBeEmptyDOMElement();
  });

  it('links to an http(s) address in a new tab, named in full', () => {
    show({ externalLink: 'https://music.example/roygbiv' });

    const link = screen.getByRole('link', { name: SPOKEN });

    expect(link).toHaveAttribute('href', 'https://music.example/roygbiv');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('stays plain text for any other address', () => {
    const { container } = show({ externalLink: 'javascript:alert(1)' });

    expect(screen.queryByRole('link')).toBeNull();
    expect(container).toHaveTextContent('Roygbiv');
  });
});
