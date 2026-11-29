/**
 * Tests for the links in a Matrix message (WFE-387): a primary or middle click
 * on a matrix.to or `matrix:` link is offered to the Matrix opener the app
 * lends and the browser default is prevented when the app opened it; any other
 * link, the right button, a click off a link and a tree with no opener leave
 * the browser alone.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { MatrixLineText } from './MatrixLineText';
import { type MatrixLinkOpener, MatrixLinkProvider } from './MatrixLinkContext';

const HTML =
  'see <a href="https://matrix.to/#/!room:a.example/$ev?via=a.example">the room</a>, ' +
  '<a href="matrix:u/lain:a.example">lain</a> or <a href="https://example.org/">the web</a>';

/** Render the message under an opener that answers {@link answer}, or under none. */
function renderLine(answer: boolean | null): ReturnType<typeof vi.fn<MatrixLinkOpener>> {
  const opener = vi.fn<MatrixLinkOpener>().mockReturnValue(answer ?? false);
  const line = <MatrixLineText line={{ text: 'see', unsafeHtml: HTML }} />;
  render(answer === null ? line : <MatrixLinkProvider opener={opener}>{line}</MatrixLinkProvider>);
  return opener;
}

/** An auxiliary click of {@link button} on {@link element}; false when its default was prevented. */
function auxClick(element: HTMLElement, button: number): boolean {
  return fireEvent(
    element,
    new MouseEvent('auxclick', { bubbles: true, cancelable: true, button }),
  );
}

describe('links in a Matrix message', () => {
  it('opens a matrix.to link in the app, with the click, and keeps the browser off it', () => {
    const opener = renderLine(true);

    const proceeded = fireEvent.click(screen.getByRole('link', { name: 'the room' }), {
      ctrlKey: true,
    });

    expect(opener).toHaveBeenCalledExactlyOnceWith(
      { kind: 'event', id: '!room:a.example', eventId: '$ev', via: ['a.example'] },
      expect.objectContaining({ button: 0, ctrlKey: true }),
    );
    expect(proceeded).toBe(false);
  });

  it('opens a matrix: link on a middle click', () => {
    const opener = renderLine(true);

    const proceeded = auxClick(screen.getByRole('link', { name: 'lain' }), 1);

    expect(opener).toHaveBeenCalledExactlyOnceWith(
      { kind: 'user', id: '@lain:a.example', via: [] },
      expect.objectContaining({ button: 1 }),
    );
    expect(proceeded).toBe(false);
  });

  it('leaves a Matrix link to the browser when the app does not open it', () => {
    const opener = renderLine(false);

    const proceeded = fireEvent.click(screen.getByRole('link', { name: 'the room' }));

    expect(opener).toHaveBeenCalledExactlyOnceWith(
      { kind: 'event', id: '!room:a.example', eventId: '$ev', via: ['a.example'] },
      expect.anything(),
    );
    expect(proceeded).toBe(true);
  });

  it('does not offer a link that is not a Matrix one', () => {
    const opener = renderLine(true);

    fireEvent.click(screen.getByRole('link', { name: 'the web' }));

    expect(opener).not.toHaveBeenCalled();
  });

  it('does not offer the right button, or a click off any link', () => {
    const opener = renderLine(true);

    const onLink = auxClick(screen.getByRole('link', { name: 'the room' }), 2);
    const offLink = fireEvent.click(screen.getByText(/see/u));

    expect(opener).not.toHaveBeenCalled();
    expect(onLink).toBe(true);
    expect(offLink).toBe(true);
  });

  it('leaves every link to the browser in a tree with no opener', () => {
    renderLine(null);

    const proceeded = fireEvent.click(screen.getByRole('link', { name: 'the room' }));

    expect(proceeded).toBe(true);
  });
});
