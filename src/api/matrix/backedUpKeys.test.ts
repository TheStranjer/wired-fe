/**
 * Tests reading the answers of the backed-up room keys endpoints (WFE-398): all
 * rooms, one room, one session, and answers that are not any of them.
 */
import { describe, expect, it } from 'vitest';

import { readAllKeys, readRoomKeys, readSessionKey } from './backedUpKeys';

/** A 200 answer with the JSON {@link body}. */
function answer(body: unknown): { status: number; body: string } {
  return { status: 200, body: typeof body === 'string' ? body : JSON.stringify(body) };
}

/** One `KeyBackupData` whose session data is tagged {@link tag}. */
function data(tag: string): unknown {
  return {
    first_message_index: 0,
    forwarded_count: 0,
    is_verified: true,
    session_data: { ephemeral: `e-${tag}`, mac: `m-${tag}`, ciphertext: `c-${tag}` },
  };
}

const ENCRYPTED_A = { ephemeral: 'e-a', mac: 'm-a', ciphertext: 'c-a' };

describe(readAllKeys, () => {
  it('reads the sessions of every room', () => {
    const body = { rooms: { '!r:x': { sessions: { s1: data('a') } }, '!q:x': { sessions: {} } } };

    const rooms = readAllKeys(answer(body));

    expect(rooms?.get('!r:x')?.get('s1')).toStrictEqual(ENCRYPTED_A);
    expect(rooms?.get('!q:x')?.size).toBe(0);
  });

  it.each(['not json', '{"rooms":{"!r:x":{}}}', '{"sessions":{}}'])('refuses %s', (text) => {
    expect(readAllKeys(answer(text))).toBeNull();
  });
});

describe(readRoomKeys, () => {
  it('reads the sessions of the room', () => {
    const rooms = readRoomKeys(answer({ sessions: { s1: data('a') } }), '!r:x');

    expect(rooms?.get('!r:x')?.get('s1')).toStrictEqual(ENCRYPTED_A);
  });

  it('refuses an answer without sessions', () => {
    expect(readRoomKeys(answer({ rooms: {} }), '!r:x')).toBeNull();
  });
});

describe(readSessionKey, () => {
  const ids = { roomId: '!r:x', sessionId: 's1' };

  it('reads the one session under its room', () => {
    const rooms = readSessionKey(answer(data('a')), ids);

    expect(rooms?.get('!r:x')?.get('s1')).toStrictEqual(ENCRYPTED_A);
  });

  it('refuses an answer without session data', () => {
    expect(readSessionKey(answer({ first_message_index: 0 }), ids)).toBeNull();
  });
});
