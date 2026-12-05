/** Tests for `/set listens` and `/set listenMaxAge` (WFE-444, decision 23). */
import { describe, expect, it, vi } from 'vitest';

import { command } from './set';
import { initialAppState } from '../../state/appState';
import { fakeCommandContext } from '../../test/commandContext';

const USAGE = 'Usage: /set listenMaxAge 30m, 5h or 2d (1 to 99, then m, h or d)';

function session() {
  const print = vi.fn<(text: string) => void>();
  return fakeCommandContext({ state: initialAppState(), print });
}

describe('/set listenMaxAge', () => {
  it.each([
    ['30m', { amount: 30, unit: 'minutes' }],
    ['5h', { amount: 5, unit: 'hours' }],
    ['2d', { amount: 2, unit: 'days' }],
  ])('takes %s', async (word, listenMaxAge) => {
    const context = session();

    await expect(command.run(`listenMaxAge ${word}`, context)).resolves.toStrictEqual({ ok: true });
    expect(context.dispatch).toHaveBeenCalledWith({
      type: 'settings',
      settings: { listenMaxAge },
    });
    expect(context.print).toHaveBeenCalledWith(`listenMaxAge = ${word}`);
  });

  it.each(['0d', '100h', 'abc'])('refuses %s with its usage', async (word) => {
    const context = session();

    await expect(command.run(`listenMaxAge ${word}`, context)).resolves.toStrictEqual({
      ok: false,
      message: USAGE,
    });
    expect(context.dispatch).not.toHaveBeenCalled();
  });
});

describe('/set listens', () => {
  it('turns the listen line off', async () => {
    const context = session();

    await command.run('listens off', context);

    expect(context.dispatch).toHaveBeenCalledWith({
      type: 'settings',
      settings: { listens: false },
    });
    expect(context.print).toHaveBeenCalledWith('listens = off');
  });
});

describe('/set listenSources', () => {
  it('stops listen lines naming their app', async () => {
    const context = session();

    await command.run('listenSources off', context);

    expect(context.dispatch).toHaveBeenCalledWith({
      type: 'settings',
      settings: { listenSources: false },
    });
    expect(context.print).toHaveBeenCalledWith('listenSources = off');
  });
});
