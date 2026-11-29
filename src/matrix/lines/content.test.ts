/** Tests for reading text, replies and relations out of message content. */
import { describe, expect, it } from 'vitest';

import { dressed, messageText, newContentOf, replacedId, replyTarget, variantOf } from './content';

const HTML = 'org.matrix.custom.html';

describe(messageText, () => {
  it('reads the body, and the HTML only for the custom HTML format', () => {
    expect(
      messageText({ body: 'hi', format: HTML, formatted_body: '<b>hi</b>' }, false),
    ).toStrictEqual({
      text: 'hi',
      unsafeHtml: '<b>hi</b>',
    });
    expect(
      messageText({ body: 'hi', format: 'other', formatted_body: '<b>hi</b>' }, false).unsafeHtml,
    ).toBeNull();
    expect(messageText({ body: 'hi', formatted_body: '<b>hi</b>' }, false).unsafeHtml).toBeNull();
    expect(
      messageText({ body: 'hi', format: HTML, formatted_body: 7 }, false).unsafeHtml,
    ).toBeNull();
    expect(
      messageText({ body: 'hi', format: HTML, formatted_body: '' }, false).unsafeHtml,
    ).toBeNull();
  });

  it('is empty without a string body', () => {
    expect(messageText({ body: 7 }, false).text).toBe('');
    expect(messageText({}, false).text).toBe('');
  });

  it('strips the quoted fallback and its blank line from a reply', () => {
    const body = '> <@a:x> quoted\n> more\n\nthe reply';

    expect(messageText({ body }, true).text).toBe('the reply');
    expect(messageText({ body }, false).text).toBe(body);
  });

  it('strips a fallback with no blank line or no reply text', () => {
    expect(messageText({ body: '> <@a:x> quoted\nthe reply' }, true).text).toBe('the reply');
    expect(messageText({ body: '> <@a:x> quoted' }, true).text).toBe('');
    expect(messageText({ body: 'no quote\n> later' }, true).text).toBe('no quote\n> later');
  });

  it('strips the leading mx-reply element from the HTML of a reply', () => {
    const formatted_body = '<mx-reply><blockquote>q</blockquote></mx-reply>the <i>reply</i>';
    const content = { body: 'x', format: HTML, formatted_body };

    expect(messageText(content, true).unsafeHtml).toBe('the <i>reply</i>');
    expect(messageText(content, false).unsafeHtml).toBe(formatted_body);
  });
});

describe(dressed, () => {
  const said = { text: 'waves', unsafeHtml: '<i>waves</i>' };

  it('puts `* name` before an emote, escaping the name in HTML', () => {
    expect(dressed('emote', 'A<b>', said)).toStrictEqual({
      text: '* A<b> waves',
      unsafeHtml: '* A&lt;b&gt; <i>waves</i>',
    });
    expect(dressed('emote', 'Al', { text: 'waves', unsafeHtml: null })).toStrictEqual({
      text: '* Al waves',
      unsafeHtml: null,
    });
  });

  it('leaves other variants alone', () => {
    expect(dressed('text', 'Al', said)).toStrictEqual(said);
  });
});

describe(variantOf, () => {
  it('maps each msgtype', () => {
    expect(variantOf('m.text')).toBe('text');
    expect(variantOf('m.notice')).toBe('notice');
    expect(variantOf('m.emote')).toBe('emote');
    expect(variantOf('m.image')).toBe('unsupported');
    expect(variantOf(undefined)).toBe('unsupported');
  });
});

describe(replyTarget, () => {
  it('reads the event a message replies to', () => {
    expect(replyTarget({ 'm.relates_to': { 'm.in_reply_to': { event_id: '$a' } } })).toBe('$a');
  });

  it('is null without a usable reply', () => {
    expect(replyTarget({})).toBeNull();
    expect(replyTarget({ 'm.relates_to': [] })).toBeNull();
    expect(replyTarget({ 'm.relates_to': { 'm.in_reply_to': {} } })).toBeNull();
    expect(replyTarget({ 'm.relates_to': { 'm.in_reply_to': { event_id: 7 } } })).toBeNull();
  });
});

describe(replacedId, () => {
  it('reads the event an m.replace relation names', () => {
    expect(replacedId({ 'm.relates_to': { rel_type: 'm.replace', event_id: '$a' } })).toBe('$a');
  });

  it('is null for any other relation', () => {
    expect(replacedId({})).toBeNull();
    expect(replacedId({ 'm.relates_to': { rel_type: 'm.thread', event_id: '$a' } })).toBeNull();
    expect(replacedId({ 'm.relates_to': { rel_type: 'm.replace', event_id: 7 } })).toBeNull();
  });
});

describe(newContentOf, () => {
  it('reads the new content object', () => {
    expect(newContentOf({ 'm.new_content': { body: 'x' } })).toStrictEqual({ body: 'x' });
    expect(newContentOf({ 'm.new_content': 'x' })).toBeNull();
    expect(newContentOf({})).toBeNull();
  });
});
