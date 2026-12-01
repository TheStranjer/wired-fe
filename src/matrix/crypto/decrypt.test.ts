/**
 * Tests for decrypting one timeline event (WFE-389): a success keeps the
 * outer ids, sender, time and `unsigned` and takes the clear type and content
 * with the sender's trust; each failure of the library maps to its reason in
 * plain words; events that must not be touched are recognised. The machine
 * and the library module are fakes.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { decryptEvent, isEncrypted, sessionIdOf } from './decrypt';
import { CRYPTO, clearText, encrypted, failure, fakeMachine } from './decryptFakes';
import { loadCrypto } from '../../crypto/load';
import { reactionsByEvent } from '../../state/matrixReactions';
import { appendSync } from '../../state/matrixTimeline';
import { EMPTY_TIMELINE, type TimelineEvent } from '../../state/matrixTimelineTypes';

vi.mock(import('../../crypto/load'), () => ({ loadCrypto: vi.fn() }));

describe(decryptEvent, () => {
  beforeEach(() => {
    vi.mocked(loadCrypto)
      .mockReset()
      .mockResolvedValue(CRYPTO as never);
  });

  it('replaces the type and content, keeping the outer id, sender, time and unsigned', async () => {
    const fake = fakeMachine();
    fake.outcomes.set('$e', clearText('hello'));

    const event = await decryptEvent(fake.machine, '!room:wired.example', encrypted('$e'));

    expect(event).toMatchObject({
      event_id: '$e',
      sender: '@bob:wired.example',
      origin_server_ts: 5,
      unsigned: { transaction_id: 'txn-$e' },
      type: 'm.room.message',
      content: { msgtype: 'm.text', body: 'hello' },
      trust: { shield: 'none', reason: null },
    });
    expect(event.utd).toBeUndefined();
  });

  it('opens an encrypted reaction as an m.reaction, which its target counts', async () => {
    const fake = fakeMachine();
    const relation = { rel_type: 'm.annotation', event_id: '$a', key: '👍' };
    fake.outcomes.set('$e', {
      clear: { type: 'm.reaction', content: { 'm.relates_to': relation } },
    });

    const event = await decryptEvent(fake.machine, '!room:wired.example', encrypted('$e'));
    const timeline = appendSync(EMPTY_TIMELINE, {
      events: [event],
      limited: false,
      prevBatch: null,
    });

    expect(event.type).toBe('m.reaction');
    expect(reactionsByEvent(timeline, '@lain:wired.example').get('$a')).toStrictEqual([
      { key: '👍', count: 1, userIds: ['@bob:wired.example'], ownEventId: null },
    ]);
  });

  it('asks the machine for the event as the server sent it, in its room', async () => {
    const fake = fakeMachine();
    fake.outcomes.set('$e', clearText('hello'));
    const raw = { event_id: '$e', type: 'm.room.encrypted', extra: 'kept', content: {} };

    await decryptEvent(fake.machine, '!room:wired.example', { ...encrypted('$e'), raw });

    const [json, room] = fake.decrypt.mock.calls[0] as [string, { value: string }];

    expect(JSON.parse(json)).toStrictEqual(raw);
    expect(room.value).toBe('!room:wired.example');
  });

  it('rebuilds the event from its fields when it has no raw form (a page of history)', async () => {
    const fake = fakeMachine();
    fake.outcomes.set('$e', clearText('hello'));

    await decryptEvent(fake.machine, '!room:wired.example', encrypted('$e'));

    const [json] = fake.decrypt.mock.calls[0] as [string];

    expect(JSON.parse(json)).toStrictEqual({
      event_id: '$e',
      type: 'm.room.encrypted',
      sender: '@bob:wired.example',
      origin_server_ts: 5,
      content: encrypted('$e').content,
    });
  });

  it.each([
    ['a missing room key', failure(CRYPTO.DecryptionErrorCode.MissingRoomKey), 'waiting_key'],
    [
      'a message index before the key starts',
      failure(CRYPTO.DecryptionErrorCode.UnknownMessageIndex),
      'before_join',
    ],
    [
      'a key the sender withheld as unverified',
      failure(CRYPTO.DecryptionErrorCode.MissingRoomKey, 'm.unverified'),
      'untrusted_device',
    ],
    [
      'a key the sender withheld from a blacklisted device',
      failure(CRYPTO.DecryptionErrorCode.MissingRoomKey, 'm.blacklisted'),
      'untrusted_device',
    ],
    [
      'a key withheld for another reason',
      failure(CRYPTO.DecryptionErrorCode.MissingRoomKey, 'm.no_olm'),
      'waiting_key',
    ],
    ['another failure', failure(CRYPTO.DecryptionErrorCode.UnableToDecrypt), 'other'],
    ['an error that is no library error', new Error('boom'), 'other'],
    ['a rejection that is no object', 'boom', 'other'],
  ])('marks %s with its reason and leaves the event as it was', async (_name, error, reason) => {
    const fake = fakeMachine();
    fake.outcomes.set('$e', { error });
    const event = encrypted('$e');

    await expect(decryptEvent(fake.machine, '!r:x', event)).resolves.toStrictEqual({
      ...event,
      utd: reason,
    });
  });

  it('marks an event whose clear form has no type and content as unreadable', async () => {
    const fake = fakeMachine();
    fake.outcomes.set('$e', 'malformed');

    const event = await decryptEvent(fake.machine, '!r:x', encrypted('$e'));

    expect(event).toMatchObject({ type: 'm.room.encrypted', utd: 'other' });
  });

  it('marks an event whose clear form is no object as unreadable', async () => {
    const fake = fakeMachine();
    fake.outcomes.set('$e', { clear: 'null' });

    const event = await decryptEvent(fake.machine, '!r:x', encrypted('$e'));

    expect(event.utd).toBe('other');
  });
});

describe(isEncrypted, () => {
  it('is true for an encrypted message', () => {
    expect(isEncrypted(encrypted('$e'))).toBe(true);
  });

  it.each([
    ['a plain message', { type: 'm.room.message' }],
    ['an encrypted state event', { state_key: '' }],
    [
      'a redacted event',
      {
        unsigned: {
          redacted_because: {
            event_id: '$r',
            type: 'm.room.redaction',
            sender: '@a:x',
            origin_server_ts: 1,
            content: {},
          },
        },
      },
    ],
  ])('is false for %s', (_name, change: Partial<TimelineEvent>) => {
    expect(isEncrypted({ ...encrypted('$e'), ...change })).toBe(false);
  });
});

describe(sessionIdOf, () => {
  it('is the session id of the content', () => {
    expect(sessionIdOf(encrypted('$e', 'S9'))).toBe('S9');
  });

  it('is null when the content has none', () => {
    expect(sessionIdOf({ ...encrypted('$e'), content: {} })).toBeNull();
  });
});
