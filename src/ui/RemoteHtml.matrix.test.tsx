/**
 * Tests for RemoteHtml's Matrix profile: the Matrix sanitizer is the one that
 * runs, and a spoiler opens on click or Enter/Space (once), never following a
 * link inside it on the first press.
 */
import { createEvent, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { RemoteHtml } from './RemoteHtml';
import { onSpoilerClick, onSpoilerKeyDown } from './spoilerReveal';

/** A body with a spoiler holding bold text and an outside paragraph. */
const SPOILER = '<p>outside</p><span data-mx-spoiler="why">the <b>secret</b></span>';

describe('RemoteHtml with the matrix profile', () => {
  it('sanitizes with the Matrix rules, not the fediverse ones', () => {
    const { container } = render(
      <RemoteHtml html="<h1>big</h1><img src='mxc://a/b'><script>x</script>" profile="matrix" />,
    );

    expect(container.querySelector('h1')).toHaveTextContent('big');
    expect(container.querySelector('img')).toHaveAttribute('data-mxc', 'mxc://a/b');
    expect(container.querySelector('script')).toBeNull();
  });

  it('keeps the fediverse rules by default', () => {
    const { container } = render(<RemoteHtml html="<h1>big</h1>" />);

    expect(container.querySelector('h1')).toBeNull();
  });

  it('reveals a spoiler on click and keeps it revealed', () => {
    render(<RemoteHtml html={SPOILER} profile="matrix" />);
    const spoiler = screen.getByRole('button');

    expect(spoiler).not.toHaveAttribute('data-revealed');

    fireEvent.click(screen.getByText('secret'));

    expect(spoiler).toHaveAttribute('data-revealed', 'true');
    expect(spoiler).toHaveAttribute('aria-expanded', 'true');
  });

  it('cancels the click that reveals, but not one on an open spoiler or outside', () => {
    render(<RemoteHtml html={SPOILER} profile="matrix" />);

    expect(fireEvent.click(screen.getByText('secret'))).toBe(false);
    expect(fireEvent.click(screen.getByText('secret'))).toBe(true);
    expect(fireEvent.click(screen.getByText('outside'))).toBe(true);
  });

  it.each(['Enter', ' '])('reveals a spoiler on the %j key', (key) => {
    render(<RemoteHtml html={SPOILER} profile="matrix" />);
    const spoiler = screen.getByRole('button');

    expect(fireEvent.keyDown(spoiler, { key })).toBe(false);
    expect(spoiler).toHaveAttribute('data-revealed', 'true');
  });

  it('ignores other keys, and keys on an open spoiler', () => {
    render(<RemoteHtml html={SPOILER} profile="matrix" />);
    const spoiler = screen.getByRole('button');

    expect(fireEvent.keyDown(spoiler, { key: 'a' })).toBe(true);
    expect(spoiler).not.toHaveAttribute('data-revealed');

    fireEvent.click(spoiler);

    expect(fireEvent.keyDown(spoiler, { key: 'Enter' })).toBe(true);
  });

  it('does nothing for the fediverse profile', () => {
    render(<RemoteHtml html="<span data-mx-spoiler>x</span>" />);
    const span = screen.getByText('x');

    expect(fireEvent.click(span)).toBe(true);
    expect(span).not.toHaveAttribute('data-revealed');
  });

  it('cancels a link click inside a hidden spoiler', () => {
    render(
      <RemoteHtml
        html='<span data-mx-spoiler><a href="https://example.org/">go</a></span>'
        profile="matrix"
      />,
    );
    const link = screen.getByRole('link', { name: 'go' });
    const click = createEvent.click(link);

    fireEvent(link, click);

    expect(click.defaultPrevented).toBe(true);
  });
});

describe('the spoiler handlers', () => {
  it('ignore an event whose target is not an element', () => {
    const preventDefault = vi.fn();

    onSpoilerClick({ target: window, preventDefault });
    onSpoilerKeyDown({ target: window, key: 'Enter', preventDefault });

    expect(preventDefault).not.toHaveBeenCalled();
  });
});
