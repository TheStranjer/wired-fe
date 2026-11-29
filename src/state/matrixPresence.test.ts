/**
 * Tests for the Matrix presence model: `m.presence` events set the latest
 * presence per user, later events replace earlier ones, malformed events are
 * skipped, and a user nobody sent a presence for reads as offline.
 */
import { describe, expect, it } from 'vitest';

import { type PresenceEvent, applyPresenceEvents, presenceFor } from './matrixPresence';

/** An `m.presence` event of {@link sender} with {@link content}. */
function event(sender: string | undefined, content: Record<string, unknown>): PresenceEvent {
  return { type: 'm.presence', ...(sender === undefined ? {} : { sender }), content };
}

describe(applyPresenceEvents, () => {
  it('keeps the state, last activity, activity flag and status message of a user', () => {
    const map = applyPresenceEvents(new Map(), [
      event('@lain:wired.example', {
        presence: 'unavailable',
        last_active_ago: 4200,
        currently_active: false,
        status_msg: 'at lunch',
      }),
    ]);

    expect(presenceFor(map, '@lain:wired.example')).toStrictEqual({
      state: 'unavailable',
      lastActiveAgoMs: 4200,
      currentlyActive: false,
      statusMsg: 'at lunch',
    });
  });

  it('leaves out the parts the server did not send, and an empty status message', () => {
    const map = applyPresenceEvents(new Map(), [
      event('@lain:wired.example', { presence: 'online', status_msg: '' }),
    ]);

    expect(presenceFor(map, '@lain:wired.example')).toStrictEqual({ state: 'online' });
  });

  it('lets a later event replace the earlier presence of the same user', () => {
    const map = applyPresenceEvents(new Map(), [
      event('@lain:wired.example', { presence: 'online', status_msg: 'here' }),
      event('@bob:wired.example', { presence: 'online' }),
      event('@lain:wired.example', { presence: 'offline' }),
    ]);

    expect(presenceFor(map, '@lain:wired.example')).toStrictEqual({ state: 'offline' });
    expect(presenceFor(map, '@bob:wired.example')).toStrictEqual({ state: 'online' });
  });

  it('keeps what earlier responses said about other users', () => {
    const first = applyPresenceEvents(new Map(), [
      event('@lain:wired.example', { presence: 'online' }),
    ]);

    const second = applyPresenceEvents(first, [
      event('@bob:wired.example', { presence: 'offline' }),
    ]);

    expect(presenceFor(second, '@lain:wired.example').state).toBe('online');
    expect(first.has('@bob:wired.example')).toBe(false);
  });

  it('skips events of another type, without a sender, with an empty sender or with an unknown state', () => {
    const map = applyPresenceEvents(new Map(), [
      { type: 'm.typing', sender: '@a:x', content: { presence: 'online' } },
      event(undefined, { presence: 'online' }),
      event('', { presence: 'online' }),
      event('@b:x', { presence: 'busy' }),
      event('@c:x', {}),
    ]);

    expect(map.size).toBe(0);
  });
});

describe(presenceFor, () => {
  it('reads a user nobody sent a presence for as offline', () => {
    expect(presenceFor(new Map(), '@nobody:wired.example')).toStrictEqual({ state: 'offline' });
  });
});
