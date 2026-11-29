/**
 * Tests for the arguments of `/join` and `/part` (WFE-372): a room alias or
 * id, `via` servers for a join, a reason for a part, and the refusals of
 * anything else.
 */
import { describe, expect, it } from 'vitest';

import { parseJoinArgs, parsePartArgs } from './roomNameArgs';

const USAGE = '/room usage';

describe(parseJoinArgs, () => {
  it('reads an alias and an id', () => {
    expect(parseJoinArgs('#room:wired.example', USAGE)).toStrictEqual({
      ok: true,
      value: { room: '#room:wired.example', via: [] },
    });
    expect(parseJoinArgs('  !abc:wired.example  ', USAGE)).toStrictEqual({
      ok: true,
      value: { room: '!abc:wired.example', via: [] },
    });
  });

  it('reads the servers after via, in any case of the word', () => {
    expect(parseJoinArgs('!abc:wired.example VIA one.example two.example', USAGE)).toStrictEqual({
      ok: true,
      value: { room: '!abc:wired.example', via: ['one.example', 'two.example'] },
    });
  });

  it('refuses a blank line, a via with no servers and other words after the room', () => {
    const usage = { ok: false, error: 'Usage: /room usage' };

    expect(parseJoinArgs('  ', USAGE)).toStrictEqual(usage);
    expect(parseJoinArgs('!abc:wired.example via', USAGE)).toStrictEqual(usage);
    expect(parseJoinArgs('!abc:wired.example one.example', USAGE)).toStrictEqual(usage);
  });

  it('refuses a word that is no alias or id', () => {
    expect(parseJoinArgs('room', USAGE)).toStrictEqual({
      ok: false,
      error: 'room is not a Matrix room alias or id (like #room:server or !id:server)',
    });
    expect(parseJoinArgs('#room', USAGE).ok).toBe(false);
  });
});

describe(parsePartArgs, () => {
  it('reads the room alone and the room with a reason', () => {
    expect(parsePartArgs('#room:wired.example', USAGE)).toStrictEqual({
      ok: true,
      value: { room: '#room:wired.example', reason: '' },
    });
    expect(parsePartArgs('!abc:wired.example  see you  later ', USAGE)).toStrictEqual({
      ok: true,
      value: { room: '!abc:wired.example', reason: 'see you  later' },
    });
  });

  it('refuses a blank line and a word that is no alias or id', () => {
    expect(parsePartArgs('   ', USAGE)).toStrictEqual({ ok: false, error: 'Usage: /room usage' });
    expect(parsePartArgs('bye now', USAGE).ok).toBe(false);
  });
});
