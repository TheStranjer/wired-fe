/**
 * Tests `getRoomMessages` and `getEventContext` against the spec's example
 * responses (fixtures/matrix/messages.json and context.json).
 */
import { describe, expect, it } from 'vitest';

import { getEventContext } from './context';
import { getRoomMessages } from './messages';
import { MATRIX_SESSION, answerMatrix } from '../../test/matrixCalls';
import context from '../fixtures/matrix/context.json';
import messages from '../fixtures/matrix/messages.json';

describe(getRoomMessages, () => {
  it('sends dir, from, to, limit and the filter as the query', async () => {
    const calls = answerMatrix(messages);

    await getRoomMessages(MATRIX_SESSION, {
      roomId: '!636q39766251:example.com',
      dir: 'b',
      from: 's345_678_333',
      to: 's1',
      limit: 3,
      filter: { contains_url: true },
    });

    const query = new URLSearchParams(calls[0]?.search);

    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe('GET');
    expect(calls[0]?.path).toBe('/v3/rooms/!636q39766251%3Aexample.com/messages');
    expect(Object.fromEntries(query)).toStrictEqual({
      dir: 'b',
      from: 's345_678_333',
      to: 's1',
      limit: '3',
      filter: '{"contains_url":true}',
    });
  });

  it('maps the spec example onto a page', async () => {
    answerMatrix(messages);

    const result = await getRoomMessages(MATRIX_SESSION, { roomId: '!r:example.com', dir: 'f' });

    expect(result).toMatchObject({
      ok: true,
      value: {
        start: 't47429-4392820_219380_26003_2265',
        end: 't47409-4357353_219380_26003_2265',
        chunk: [{ type: 'm.room.message' }, { type: 'm.room.name' }],
        state: [],
      },
    });
  });

  it('reports the end of the timeline as a null end', async () => {
    answerMatrix({ start: 's1', chunk: [], state: [] });

    await expect(
      getRoomMessages(MATRIX_SESSION, { roomId: '!r:example.com', dir: 'b' }),
    ).resolves.toStrictEqual({
      ok: true,
      value: { start: 's1', end: null, chunk: [], state: [] },
    });
  });

  it('fails with a parse error on an event without an id', async () => {
    answerMatrix({ start: 's1', chunk: [{ type: 'm.room.message' }] });

    const result = await getRoomMessages(MATRIX_SESSION, { roomId: '!r:example.com', dir: 'b' });

    expect(result.ok).toBe(false);
  });
});

describe(getEventContext, () => {
  it('maps the spec example and asks for the event by id', async () => {
    const calls = answerMatrix(context);

    const result = await getEventContext(MATRIX_SESSION, {
      roomId: '!636q39766251:example.com',
      eventId: '$f3h4d129462ha:example.com',
      limit: 3,
      filter: { types: ['m.room.message'] },
    });

    expect(calls[0]?.path).toBe(
      '/v3/rooms/!636q39766251%3Aexample.com/context/%24f3h4d129462ha%3Aexample.com',
    );
    expect(new URLSearchParams(calls[0]?.search).get('limit')).toBe('3');
    expect(new URLSearchParams(calls[0]?.search).get('filter')).toBe(
      '{"types":["m.room.message"]}',
    );
    expect(result).toMatchObject({
      ok: true,
      value: {
        start: 't27-54_2_0_2',
        end: 't29-57_2_0_2',
        eventsBefore: [{ type: 'm.room.name' }],
        event: { type: 'm.room.message' },
        eventsAfter: [{ type: 'm.room.message' }],
        state: [{ type: 'm.room.member' }],
      },
    });
  });

  it('defaults everything the homeserver leaves out', async () => {
    answerMatrix({});

    await expect(
      getEventContext(MATRIX_SESSION, { roomId: '!r:example.com', eventId: '$e' }),
    ).resolves.toStrictEqual({
      ok: true,
      value: { start: null, end: null, eventsBefore: [], event: null, eventsAfter: [], state: [] },
    });
  });
});
