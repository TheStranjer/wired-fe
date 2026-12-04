/**
 * Tests for one Matrix room line (decision 15): the IRC form with its nick and
 * clock, the card form, an emote without a nick, and the words that mark a
 * notice, an unsent or failed echo, an edit, a deleted message and an
 * unsupported one (a deleted one with its reason when it has one); a media line
 * carries its media; a line shows its label, and a reply the message it
 * answers, which a click jumps to (WFE-385).
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { MatrixLineView, type MatrixLineViewProps } from './MatrixLineView';
import type { MatrixLine } from '../matrix/lines/types';
import { AppStateProvider } from '../state/StateContext';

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
    <AppStateProvider>
      <MatrixLineView
        accountKey={null}
        clockFormat="24h"
        density="lines"
        label={null}
        line={{ ...LINE, ...line }}
        onJump={vi.fn()}
        onReact={noop}
        reply={null}
        {...extras}
      />
    </AppStateProvider>,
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

  it.each([
    [
      'waiting_key',
      "[Unable to decrypt this message: waiting for the key from the sender's device]",
    ],
    [
      'later_key',
      '[Unable to decrypt this message: the key this device received only opens later messages]',
    ],
    [
      'untrusted_device',
      '[Unable to decrypt this message: your device was not trusted by the sender]',
    ],
    ['other', '[Unable to decrypt this message]'],
  ] as const)('says why an encrypted message cannot be read (%s)', (reason, words) => {
    view({ variant: 'undecryptable', text: '', undecryptable: reason });

    expect(screen.getByText(words)).toBeInTheDocument();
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

  it('says in words why a message was deleted, when the redaction gave a reason', () => {
    view({ redacted: true, text: '', redactedReason: 'spam' });

    expect(screen.getByText('[message deleted: spam]')).toBeInTheDocument();
  });

  it('shows the label of a line in both densities', () => {
    view({}, { label: 'a3' });

    expect(screen.getByText('[a3]')).toBeInTheDocument();
  });

  it('shows the label in a card head', () => {
    view({}, { label: 'b4', density: 'cards' });

    expect(screen.getByText('[b4]')).toBeInTheDocument();
  });

  it('opens a reply with the message it answers, which a click jumps to', () => {
    const onJump = vi.fn();
    view(
      {},
      { reply: { eventId: '$0', quoted: { name: 'Lain', excerpt: 'hello wired' } }, onJump },
    );

    fireEvent.click(screen.getByRole('button', { name: '↳ replying to Lain: hello wired' }));

    expect(onJump).toHaveBeenCalledExactlyOnceWith('$0');
  });

  it('opens a reply in a card with the message it answers', () => {
    view(
      {},
      {
        density: 'cards',
        reply: { eventId: '$0', quoted: { name: 'Lain', excerpt: 'hello wired' } },
      },
    );

    expect(screen.getByRole('button', { name: /^↳ replying to Lain/u })).toBeInTheDocument();
  });

  it('says a reply answers a message when the window no longer holds it', () => {
    view({}, { reply: { eventId: '$0', quoted: null } });

    expect(screen.getByText('↳ replying to a message')).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
