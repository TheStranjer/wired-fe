/**
 * Tests for one Matrix room line (decision 15): the IRC form with its nick and
 * clock, the card form, an emote without a nick, and the words that mark a
 * notice, an unsent or failed echo, an edit, a deleted message and an
 * unsupported one; a media line carries its media.
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { MatrixLineView, type MatrixLineViewProps } from './MatrixLineView';
import type { MatrixLine } from '../matrix/lines/types';

/** A click on a reaction chip that nothing here looks at. */
function noop(): void {
  return undefined;
}

/** A plain text line from Bob. */
const LINE: MatrixLine = {
  eventId: '$1',
  variant: 'text',
  sender: { userId: '@bob:wired.example', name: 'Bob' },
  ts: Date.UTC(2026, 0, 2, 23, 4),
  isOwn: false,
  pending: false,
  failed: false,
  redacted: false,
  edited: false,
  text: 'present day',
  unsafeHtml: null,
  replyTo: null,
};

/** The view of {@link line}, in IRC density unless {@link extras} say otherwise. */
function view(line: Partial<MatrixLine>, extras: Partial<MatrixLineViewProps> = {}): void {
  render(
    <MatrixLineView
      accountKey={null}
      clockFormat="24h"
      density="lines"
      line={{ ...LINE, ...line }}
      onReact={noop}
      {...extras}
    />,
  );
}

describe(MatrixLineView, () => {
  it('shows the clock, the sender nick and the text in IRC density', () => {
    view({});

    expect(screen.getByTitle('@bob:wired.example')).toHaveTextContent('Bob');
    expect(screen.getByText('present day')).toBeInTheDocument();
    expect(screen.queryByRole('article')).toBeNull();
  });

  it('shows a head over the body as a card in card density', () => {
    view({}, { density: 'cards' });

    expect(screen.getByRole('article')).toHaveTextContent('present day');
    expect(screen.getByTitle('@bob:wired.example')).toBeInTheDocument();
  });

  it('shows an emote without a nick, its text already naming the sender', () => {
    view({ variant: 'emote', text: '* Bob waves' });

    expect(screen.getByText('* Bob waves')).toBeInTheDocument();
    expect(screen.queryByTitle('@bob:wired.example')).toBeNull();
  });

  it('shows a notice as a plain line', () => {
    view({ variant: 'notice', text: 'a notice' });

    expect(screen.getByText('a notice')).toBeInTheDocument();
  });

  it('shows an unsent echo as a plain line', () => {
    view({ pending: true, text: 'on its way' });

    expect(screen.getByText('on its way')).toBeInTheDocument();
  });

  it('says in words that sending failed', () => {
    view({ failed: true });

    expect(screen.getByText('[not sent]')).toBeInTheDocument();
  });

  it('says in words that a line was edited', () => {
    view({ edited: true });

    expect(screen.getByText('(edited)')).toBeInTheDocument();
  });

  it('says in words that a message type is not supported, and still shows its body', () => {
    view({ variant: 'unsupported', text: 'body of it' });

    expect(screen.getByText('[unsupported message]')).toBeInTheDocument();
    expect(screen.getByText('body of it')).toBeInTheDocument();
  });

  it('says in words that a message was deleted instead of showing text', () => {
    view({ redacted: true, text: '' });

    expect(screen.getByText('[message deleted]')).toBeInTheDocument();
  });

  it('shows the media of a media line', () => {
    view({
      variant: 'file',
      text: 'notes.txt',
      media: {
        kind: 'file',
        url: 'mxc://wired.example/notes',
        name: 'notes.txt',
        mimetype: null,
        size: null,
        width: null,
        height: null,
        thumbnailUrl: null,
      },
    });

    expect(screen.getByRole('button', { name: 'Download notes.txt' })).toBeInTheDocument();
  });
});
