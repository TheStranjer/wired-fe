/**
 * Tests for `/filters add`: the default contexts, each flag, the refusals, the
 * instance's own refusal, and the filter cache after the change.
 */
import { describe, expect, it } from 'vitest';

import { capabilitiesOn } from '../../capabilities/testCapabilities';
import { FILTER_ACCOUNT } from '../../test/filterDesk';
import { refuseFilters, serveFilters } from '../../test/filterServer';
import { failureOf, filtersSession, filtersState } from '../../test/filtersSession';

const { origin, key } = FILTER_ACCOUNT;

function session() {
  return filtersSession(filtersState(capabilitiesOn('wired', ['filtersV1'])));
}

describe('/filters add', () => {
  it('adds a filter with the default contexts and refreshes the cache', async () => {
    const instance = serveFilters(origin, []);
    const run = session();

    const outcome = await run.run('add two words');

    expect(outcome.ok).toBe(true);
    expect(instance.calls.map((call) => call.body)).toStrictEqual([
      { phrase: 'two words', context: ['home', 'notifications', 'public', 'thread'] },
    ]);
    expect(run.printed()).toStrictEqual(['Added a filter for “two words”.']);
    expect(
      run
        .state()
        .filters.get(key)
        ?.map((one) => one.id),
    ).toStrictEqual(['made']);
  });

  it('adds with every flag, keeping a quoted phrase', async () => {
    const instance = serveFilters(origin, []);

    await session().run('add "big  cats" --context public,HOME --whole --expires 1d');

    expect(instance.calls[0]?.body).toStrictEqual({
      phrase: 'big  cats',
      context: ['home', 'public'],
      whole_word: true,
      expires_in: 86_400,
    });
  });

  it.each([
    ['30m', 1800],
    ['1h', 3600],
    ['6h', 21_600],
    ['12h', 43_200],
    ['1d', 86_400],
    ['7d', 604_800],
  ])('sends --expires %s as %i seconds', async (word, seconds) => {
    const instance = serveFilters(origin, []);

    await session().run(`add x --expires ${word}`);

    expect(instance.calls[0]?.body).toMatchObject({ expires_in: seconds });
  });

  it.each([
    ['add', 'Usage: /filters'],
    ['add x --nope', 'Usage: /filters'],
    ['add "x', 'Usage: /filters'],
    ['add x --context', '--context takes home,notifications,public,thread,account'],
    ['add x --context home,nowhere', '--context takes'],
    ['add x --expires', '--expires takes 30m, 1h, 6h, 12h, 1d, 7d'],
    ['add x --expires 2d', '--expires takes'],
  ])('refuses %j', async (args, message) => {
    const outcome = await session().run(args);

    expect(failureOf(outcome)).toContain(message);
  });

  it("reports the instance's refusal of a new filter", async () => {
    refuseFilters(origin, 'post', 'Phrase is taken');

    const outcome = await session().run('add x');

    expect(failureOf(outcome)).toBe('HTTP 422: Phrase is taken');
  });

  it('warns when the list cannot be reloaded after a change', async () => {
    serveFilters(origin, []);
    refuseFilters(origin, 'get', 'down');
    const run = session();

    const outcome = await run.run('add x');

    expect(outcome.ok).toBe(true);
    expect(run.print).toHaveBeenLastCalledWith(expect.stringContaining('down'), 'warn');
  });
});
