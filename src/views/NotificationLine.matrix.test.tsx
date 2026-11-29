/**
 * Tests for a Matrix mention in the scrollback (WFE-381): in either density it
 * is one `***` line, `@bob:wired.example mentioned you in The Wired: "words"`,
 * whose handle is the click target that points the address bar at the room's
 * route at the mentioning event (`#/!room/$event`) instead of opening a
 * profile; and the sentence, with its translated words, for a notification
 * that carries no Matrix facts.
 */
import { fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { NotificationLine } from './NotificationLine';
import { notificationText } from './notificationText';
import type { Notification } from '../api/schemas/notification';
import { matrixAccount } from '../matrix/mentionAccount';
import { DEFAULT_SETTINGS } from '../state/settings';
import { installFakeLocale } from '../test/i18n';
import { LINE_SETTINGS } from '../test/lineSettings';
import { lineText, renderLine, seeded } from '../test/notificationCards';

/** A Matrix mention of {@link body} in a room called The Wired; with {@link room} false, one without the room facts. */
function mention(body: string, room = true): Notification {
  const matrix = { roomId: '!room:wired.example', roomName: 'The Wired', eventId: '$evt', body };
  return {
    id: 'matrix:$evt',
    type: 'matrix_mention',
    kind: 'matrix_mention',
    created_at: '2026-11-12T21:14:05.000Z',
    account: matrixAccount('@bob:wired.example', 'Bob', '2026-11-12T21:14:05.000Z'),
    status: null,
    emoji: null,
    report: null,
    chat_message: null,
    ...(room ? { matrix } : {}),
  };
}

describe.each([
  ['lines', LINE_SETTINGS],
  ['cards', DEFAULT_SETTINGS],
])('a Matrix mention with %s density', (_name, settings) => {
  afterEach(() => {
    window.location.hash = '';
  });

  it('is one line naming the sender, the room and the words', () => {
    const view = renderLine(NotificationLine, seeded(mention('hello there'), settings));

    expect(lineText(view.container)).toContain(
      '@bob:wired.example mentioned you in The Wired: "hello there"',
    );
  });

  it('opens the room at the event when the sender is clicked, leaving profiles alone', () => {
    renderLine(NotificationLine, seeded(mention('hello'), settings));

    fireEvent.click(screen.getByRole('button', { name: '@bob:wired.example' }));

    expect(window.location.hash).toBe('#/!room:wired.example/$evt');
    expect(screen.getByRole('region', { name: 'windows' }).textContent).not.toContain('bob');
  });
});

describe('the sentence of a Matrix mention', () => {
  const viewer = { origin: 'https://wired.example', accountId: null };

  it('says "(no text)" for an empty message', () => {
    expect(notificationText(mention(''), null, viewer)).toBe(
      '@bob:wired.example mentioned you in The Wired: (no text)',
    );
  });

  it('is built from the catalog', () => {
    installFakeLocale({
      views: { notification: { matrix_mention: 'XX {actor} @ {room} / {excerpt}' } },
    });

    expect(notificationText(mention('hi'), null, viewer)).toBe(
      'XX @bob:wired.example @ The Wired / "hi"',
    );
  });

  it('still reads when the notification carries no room facts', () => {
    expect(notificationText(mention('hi', false), null, viewer)).toBe(
      '@bob:wired.example mentioned you in : (no text)',
    );
  });
});
