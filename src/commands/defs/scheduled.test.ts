/**
 * Tests for /scheduled: opening the window, `cancel` and `move` by row number
 * (from the window's list, else the instance's), the five-minute rule, the
 * refusals and failures, and `/as`.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { command as as } from './as';
import { command } from './scheduled';
import type { AppState } from '../../state/appState';
import { appReducer, type AppAction } from '../../state/reducer';
import { shownScheduled } from '../../state/scheduledActions';
import {
  SCHEDULE_BOB,
  SCHEDULE_LAIN,
  SCHEDULE_ORIGIN,
  scheduleContext,
  scheduledAt,
  scheduleState,
} from '../../test/scheduled';
import { server } from '../../test/server';
import { activeWindow } from '../../windows/model';
import type { CommandOutcome } from '../types';

const LIST = `${SCHEDULE_ORIGIN}/api/v1/scheduled_statuses`;

/** A running session whose state the commands move. */
function session(initial: AppState = scheduleState()) {
  let state = initial;
  const dispatch = (action: AppAction): void => {
    state = appReducer(state, action);
  };
  const print = vi.fn<(text: string) => void>();
  const context = () => scheduleContext(state, dispatch, print);
  return {
    state: () => state,
    dispatch,
    print,
    run: async (args: string): Promise<CommandOutcome> => await command.run(args, context()),
    as: async (args: string): Promise<CommandOutcome> => await as.run(args, context()),
  };
}

/** Serve the list, latest first, and record the changes and who made them. */
function serve(): string[] {
  const calls: string[] = [];
  server.use(
    http.get(LIST, () => HttpResponse.json([scheduledAt('late', 14), scheduledAt('soon', 12)])),
    http.delete(`${LIST}/:id`, ({ params, request }) => {
      calls.push(`DELETE ${String(params['id'])} ${request.headers.get('authorization') ?? ''}`);
      return HttpResponse.json({});
    }),
    http.put(`${LIST}/:id`, async ({ params, request }) => {
      calls.push(`PUT ${String(params['id'])} ${JSON.stringify(await request.json())}`);
      return HttpResponse.json(scheduledAt(String(params['id']), 16));
    }),
  );
  return calls;
}

/** The failure message of {@link outcome}. */
function messageOf(outcome: CommandOutcome): string {
  return outcome.ok ? '' : outcome.message;
}

describe('/scheduled', () => {
  it('declares its name, grammar and hotkey', () => {
    expect(command.name).toBe('scheduled');
    expect(command.usage).toBe('/scheduled [cancel <n> | move <n> <time>]');
    expect(command.summary).toBe('List, move or cancel scheduled posts');
    expect(command.bindings?.map((binding) => binding.chord)).toStrictEqual([
      'Ctrl+b Shift+s',
      'Ctrl+b Shift+s',
    ]);
  });

  it("opens the active account's window", async () => {
    const run = session();

    await run.run('');

    expect(activeWindow(run.state().windows).ref).toStrictEqual({
      kind: 'scheduled',
      accountKey: SCHEDULE_LAIN.key,
      target: null,
    });
  });

  it("opens another account's window through /as", async () => {
    const run = session();

    await run.as('2 /scheduled');

    expect(activeWindow(run.state().windows).title).toBe('scheduled/bob');
  });

  it('refuses when nobody is signed in', async () => {
    const signedOut = session(
      appReducer(scheduleState(), {
        type: 'accounts',
        accounts: [],
        activeKey: null,
      }),
    );

    const opened = await signedOut.run('');
    const cancelled = await signedOut.run('cancel 1');

    expect(opened.ok).toBe(false);
    expect(cancelled.ok).toBe(false);
  });

  it("cancels by number, soonest first, as the focused window's account", async () => {
    const calls = serve();
    const run = session();
    await run.as('2 /scheduled');

    await run.run('cancel 1');

    expect(calls).toStrictEqual(['DELETE soon Bearer token-bob']);
    expect(run.print).toHaveBeenCalledWith('Cancelled the post scheduled for 2026-12-05 12:00.');
  });

  it("uses the window's list when it has one, and takes the post off it", async () => {
    const calls = serve();
    const run = session();
    await run.run('');
    run.dispatch({
      type: 'scheduled',
      accountKey: SCHEDULE_LAIN.key,
      change: { kind: 'load', items: [scheduledAt('shown', 11)] },
    });

    await run.run('cancel 1');

    expect(calls).toStrictEqual(['DELETE shown Bearer token-lain']);
    expect(shownScheduled(run.state(), SCHEDULE_LAIN.key)).toStrictEqual([]);
  });

  it('moves by number to a quoted local time', async () => {
    const calls = serve();
    const run = session();

    const outcome = await run.run('move 2 "2026-12-05 16:00"');

    const at = new Date(2026, 11, 5, 16, 0).toISOString();

    expect(outcome.ok).toBe(true);
    expect(calls).toStrictEqual([`PUT late {"scheduled_at":"${at}"}`]);
    expect(run.print).toHaveBeenCalledWith('Scheduled for 2026-12-05 16:00.');
  });

  it('acts on the other account through /as', async () => {
    const calls = serve();
    const run = session();

    await run.as(`${SCHEDULE_BOB.handle} /scheduled cancel 2`);

    expect(calls).toStrictEqual(['DELETE late Bearer token-bob']);
  });

  it('refuses a move that is too soon before sending anything', async () => {
    const outcome = await session().run('move 1 +4m');
    const soon = await session().run('move 1 2026-12-05 09:04');

    expect(outcome.ok).toBe(false);
    expect(messageOf(soon)).toContain('the earliest is 2026-12-05 09:05');
  });

  it.each(['nonsense', 'cancel', 'cancel 0', 'move x +2h'])(
    'answers %j with the usage',
    async (args) => {
      const outcome = await session().run(args);

      expect(messageOf(outcome)).toContain('Usage: /scheduled');
    },
  );

  it.each(['cancel 9', 'move 9 +2h'])('says %j names no post', async (args) => {
    serve();

    const outcome = await session().run(args);

    expect(messageOf(outcome)).toBe('No scheduled post number 9');
  });

  it('reports a list that cannot be read', async () => {
    server.use(http.get(LIST, () => HttpResponse.json({ error: 'down' }, { status: 500 })));

    const outcome = await session().run('cancel 1');

    expect(messageOf(outcome)).toContain('down');
  });

  it.each(['cancel 1', 'move 1 +2h'])('reports a refused %j', async (args) => {
    serve();
    server.use(
      http.delete(`${LIST}/:id`, () => HttpResponse.json({ error: 'gone' }, { status: 404 })),
      http.put(`${LIST}/:id`, () => HttpResponse.json({ error: 'gone' }, { status: 422 })),
    );

    const outcome = await session().run(args);

    expect(messageOf(outcome)).toContain('gone');
  });
});
