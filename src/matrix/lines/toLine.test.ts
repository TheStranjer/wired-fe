/** Tests for mapping Matrix room messages to lines. */
import { describe, expect, it } from 'vitest';

import { ME, messageEvent, roster, sent } from './lineFixtures';
import { toLine } from './toLine';
import type { MatrixLine } from './types';
import { appendSync } from '../../state/matrixTimeline';
import { addLocalEcho, failLocalEcho } from '../../state/matrixTimelineEcho';
import { applyRedaction } from '../../state/matrixTimelineEdit';
import { EMPTY_TIMELINE, localEchoId, type MatrixTimeline } from '../../state/matrixTimelineTypes';

const MEMBERS = roster({ [ME]: 'Lain', '@eiri:wired.example': 'Eiri' });
const EIRI = '@eiri:wired.example';

/** The line of the entry `id` of `timeline`. */
function lineIn(timeline: MatrixTimeline, id: string): MatrixLine | null | undefined {
  return [...timeline.byId.values()]
    .filter((entry) => entry.id === id)
    .map((entry) => toLine(entry, MEMBERS, ME))
    .at(0);
}

describe(toLine, () => {
  it('maps m.text to its body, with the sender and own flag', () => {
    const line = toLine(
      sent(messageEvent('$a', { msgtype: 'm.text', body: 'hello' }, EIRI)),
      MEMBERS,
      ME,
    );

    expect(line).toStrictEqual({
      eventId: '$a',
      variant: 'text',
      sender: { userId: EIRI, name: 'Eiri' },
      ts: 42,
      isOwn: false,
      pending: false,
      failed: false,
      redacted: false,
      edited: false,
      text: 'hello',
      unsafeHtml: null,
      replyTo: null,
    });
  });

  it('marks the lines of the signed-in user as own', () => {
    const line = toLine(sent(messageEvent('$a', { msgtype: 'm.text', body: 'x' })), MEMBERS, ME);

    expect(line?.isOwn).toBe(true);
  });

  it('maps m.notice to a notice', () => {
    const line = toLine(
      sent(messageEvent('$a', { msgtype: 'm.notice', body: 'beep' })),
      MEMBERS,
      ME,
    );

    expect(line).toMatchObject({ variant: 'notice', text: 'beep' });
  });

  it('renders m.emote as `* name body`', () => {
    const line = toLine(
      sent(messageEvent('$a', { msgtype: 'm.emote', body: 'waves' })),
      MEMBERS,
      ME,
    );

    expect(line).toMatchObject({ variant: 'emote', text: '* Lain waves' });
  });

  it('shows the body of an unknown msgtype as unsupported', () => {
    const image = toLine(
      sent(messageEvent('$a', { msgtype: 'm.image', body: 'cat.png' })),
      MEMBERS,
      ME,
    );
    const none = toLine(sent(messageEvent('$b', { body: 'odd' })), MEMBERS, ME);

    expect(image).toMatchObject({ variant: 'unsupported', text: 'cat.png' });
    expect(none).toMatchObject({ variant: 'unsupported', text: 'odd' });
  });

  it('uses the display name, disambiguated when it is shared', () => {
    const shared = roster({ [ME]: 'Lain', [EIRI]: 'Lain' });
    const line = toLine(
      sent(messageEvent('$a', { msgtype: 'm.text', body: 'x' }, EIRI)),
      shared,
      ME,
    );

    expect(line?.sender).toStrictEqual({ userId: EIRI, name: `Lain (${EIRI})` });
  });

  it('falls back to the user id for a sender with no name', () => {
    const line = toLine(
      sent(messageEvent('$a', { msgtype: 'm.text', body: 'x' }, '@x:y')),
      MEMBERS,
      ME,
    );

    expect(line?.sender.name).toBe('@x:y');
  });

  it('keeps formatted_body as unsafeHtml only for the custom HTML format', () => {
    const html = {
      msgtype: 'm.text',
      body: 'b',
      format: 'org.matrix.custom.html',
      formatted_body: '<b>b</b>',
    };

    expect(toLine(sent(messageEvent('$a', html)), MEMBERS, ME)?.unsafeHtml).toBe('<b>b</b>');
    expect(
      toLine(sent(messageEvent('$b', { ...html, format: 'x' })), MEMBERS, ME)?.unsafeHtml,
    ).toBeNull();
  });

  it('puts the name before the HTML of an emote', () => {
    const emote = {
      msgtype: 'm.emote',
      body: 'w',
      format: 'org.matrix.custom.html',
      formatted_body: '<i>w</i>',
    };

    expect(toLine(sent(messageEvent('$a', emote)), MEMBERS, ME)?.unsafeHtml).toBe(
      '* Lain <i>w</i>',
    );
  });

  it('records a reply and strips its fallback from the body and the HTML', () => {
    const reply = {
      msgtype: 'm.text',
      body: '> <@eiri:wired.example> hi\n\nhello back',
      format: 'org.matrix.custom.html',
      formatted_body: '<mx-reply><blockquote>hi</blockquote></mx-reply>hello back',
      'm.relates_to': { 'm.in_reply_to': { event_id: '$orig' } },
    };

    expect(toLine(sent(messageEvent('$a', reply)), MEMBERS, ME)).toMatchObject({
      replyTo: '$orig',
      text: 'hello back',
      unsafeHtml: 'hello back',
    });
  });

  it('is not a line for an edit or for an event that is not a message', () => {
    const edit = {
      msgtype: 'm.text',
      body: '* new',
      'm.new_content': { msgtype: 'm.text', body: 'new' },
      'm.relates_to': { rel_type: 'm.replace', event_id: '$a' },
    };
    const reaction = { ...messageEvent('$r', {}), type: 'm.reaction' };

    expect(toLine(sent(messageEvent('$e', edit)), MEMBERS, ME)).toBeNull();
    expect(toLine(sent(reaction), MEMBERS, ME)).toBeNull();
  });

  it('keeps a redacted message as an empty line', () => {
    const timeline = appendSync(EMPTY_TIMELINE, {
      events: [messageEvent('$a', { msgtype: 'm.emote', body: 'x' })],
      limited: false,
      prevBatch: null,
    });
    const redaction = { ...messageEvent('$r', { redacts: '$a' }), type: 'm.room.redaction' };

    expect(lineIn(applyRedaction(timeline, redaction), '$a')).toMatchObject({
      redacted: true,
      text: '',
      unsafeHtml: null,
      variant: 'text',
    });
  });

  it('flags a pending echo, then a failed one', () => {
    const echo = addLocalEcho(EMPTY_TIMELINE, 't1', {
      type: 'm.room.message',
      sender: ME,
      origin_server_ts: 1,
      content: { msgtype: 'm.text', body: 'sending' },
    });
    const failed = failLocalEcho(echo, 't1', 'offline');

    expect(lineIn(echo, localEchoId('t1'))).toMatchObject({
      eventId: 'local:t1',
      pending: true,
      failed: false,
    });
    expect(lineIn(failed, localEchoId('t1'))).toMatchObject({ pending: false, failed: true });
  });
});
