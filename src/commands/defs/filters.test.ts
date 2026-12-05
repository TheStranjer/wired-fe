/**
 * Tests for /filters: its declaration, opening the window, `remove` by phrase
 * and by row number, its failures, the `filtersV1` gate and `/as`.
 */
import { describe, expect, it } from 'vitest';

import { command } from './filters';
import { capabilitiesOn } from '../../capabilities/testCapabilities';
import { type AppState, initialAppState } from '../../state/appState';
import { fakeCommandContext } from '../../test/commandContext';
import { FILTER_ACCOUNT, filterV1 } from '../../test/filterDesk';
import { refuseFilters, serveFilters } from '../../test/filterServer';
import {
  CAT_FILTERS,
  failureOf,
  filtersRegistry,
  filtersSession,
  filtersState,
} from '../../test/filtersSession';
import { activeWindow, STATUS_WINDOW_ID } from '../../windows/model';
import { availableCommands } from '../available';

const { origin, key } = FILTER_ACCOUNT;
const SUPPORTED = capabilitiesOn('wired', ['filtersV1']);

function session(initial: AppState = filtersState(SUPPORTED)) {
  return filtersSession(initial);
}

/** Signed in, with no filter list read yet. */
function uncached() {
  return session({ ...filtersState(SUPPORTED), filters: initialAppState().filters });
}

describe('/filters', () => {
  it('declares its name, alias, flag and grammar', () => {
    expect(command.name).toBe('filters');
    expect(command.aliases).toStrictEqual(['filter']);
    expect(command.requires).toBe('filtersV1');
    expect(command.usage).toContain('/filters [add <phrase>');
    expect(command.summary).toBe('List, add and remove keyword filters');
  });

  it('declares its hotkeys', () => {
    expect(command.bindings?.map((binding) => binding.chord)).toStrictEqual([
      'Ctrl+b Shift+f',
      'Ctrl+b Shift+f',
      'w Shift+f',
    ]);
  });

  it("opens the account's window once, and focuses it again", async () => {
    const run = session();

    await run.run('');
    const opened = run.state().windows.windows.length;
    await run.run('');

    expect(run.state().windows.windows).toHaveLength(opened);
    expect(activeWindow(run.state().windows)).toMatchObject({
      ref: { kind: 'filters', accountKey: key, target: null },
      title: 'filters · @lain@wired.example',
    });
  });

  it('acts as the active account where the focused window names none', async () => {
    const run = session();
    run.dispatch({ type: 'windows', action: { type: 'activate', id: STATUS_WINDOW_ID } });

    await run.run('');

    expect(activeWindow(run.state().windows).ref.accountKey).toBe(key);
  });

  it.each(['remove', 'bogus'])('answers %j with the usage', async (args) => {
    const outcome = await session().run(args);

    expect(failureOf(outcome)).toContain('Usage: /filters');
  });

  it('refuses an unknown placement', async () => {
    const outcome = await session().run('--in nowhere');

    expect(failureOf(outcome)).toContain('--in takes');
  });

  it('removes the one filter with that phrase, in any case', async () => {
    const instance = serveFilters(origin, [filterV1('spoilers')]);
    const run = session();

    await run.run('remove "SPOILERS"');

    expect(instance.calls).toMatchObject([{ method: 'DELETE', id: 'spoilers' }]);
    expect(run.printed()).toStrictEqual(['Removed the filter “spoilers”.']);
    expect(run.state().filters.get(key)).toStrictEqual([]);
  });

  it('lists several matches by row number and removes none', async () => {
    const instance = serveFilters(origin, [filterV1('dogs'), ...CAT_FILTERS]);
    const run = session();

    const outcome = await run.run('remove cats');

    expect(run.printed()).toStrictEqual(['#2 cats — home', '#3 Cats — public']);
    expect(failureOf(outcome)).toBe('Several filters match “cats”. Use /filters remove #<n>');
    expect(instance.calls).toStrictEqual([]);
  });

  it('says no filter has that phrase', async () => {
    serveFilters(origin, CAT_FILTERS);

    const outcome = await session().run('remove dogs');

    expect(failureOf(outcome)).toBe('No filter with the phrase “dogs”');
  });

  it("removes by the row number of the window's list", async () => {
    const instance = serveFilters(origin, CAT_FILTERS);
    const run = session();
    run.dispatch({ type: 'filters', accountKey: key, filters: CAT_FILTERS });

    await run.run('remove #2');

    expect(instance.calls).toMatchObject([{ method: 'DELETE', id: '2' }]);
    expect(instance.reads()).toBe(1);
  });

  it('reads the list for a row number when none is cached', async () => {
    const instance = serveFilters(origin, CAT_FILTERS);

    await uncached().run('remove #1');

    expect(instance.calls).toMatchObject([{ method: 'DELETE', id: '1' }]);
  });

  it('says a row number names no filter', async () => {
    const outcome = await session().run('remove #9');

    expect(failureOf(outcome)).toBe('No filter number 9');
  });

  it.each(['remove cats', 'remove #1'])('reports a list %j cannot read', async (args) => {
    refuseFilters(origin, 'get', 'down');

    const outcome = await uncached().run(args);

    expect(failureOf(outcome)).toContain('down');
  });

  it('reports a refused removal', async () => {
    serveFilters(origin, [filterV1('spoilers')]);
    refuseFilters(origin, 'delete', 'gone');

    const outcome = await session().run('remove spoilers');

    expect(failureOf(outcome)).toContain('gone');
  });

  it('works through /as, with the other account and by the alias', async () => {
    const instance = serveFilters(origin, []);
    const run = session();

    await run.as('2 /filter add x');
    await run.as('2 /filters');

    expect(instance.calls[0]?.auth).toBe('Bearer bob-token');
    expect(activeWindow(run.state().windows).title).toBe('filters · @bob@wired.example');
  });

  it('is hidden and refused without the flag', async () => {
    const capabilities = capabilitiesOn('wired', []);
    const narrowed = availableCommands(filtersRegistry(), { signedIn: true, capabilities });

    const outcome = await session(filtersState(capabilities)).run('');

    expect(narrowed.byName.has('filters')).toBe(false);
    expect(narrowed.byName.has('filter')).toBe(false);
    expect(failureOf(outcome)).toContain("can't list your filters");
  });

  it('refuses when nobody is signed in', async () => {
    const outcome = await command.run('', fakeCommandContext());

    expect(outcome.ok).toBe(false);
  });
});
