/**
 * Tests for `/set timestamps` (WFE-431, decision 15), and for every enum knob
 * turning through `/set`.
 */
import { describe, expect, it } from 'vitest';

import { command } from './set';
import { initialAppState } from '../../state/appState';
import { fakeCommandContext } from '../../test/commandContext';
import type { CommandContext } from '../types';

/** A context over a default session. */
function context(): CommandContext {
  return fakeCommandContext({ state: initialAppState() });
}

describe('/set timestamps', () => {
  it.each([
    ['clockFormat', '12h'],
    ['defaultVisibility', 'unlisted'],
    ['density', 'lines'],
    ['openIn', 'float'],
    ['replyIn', 'hidden'],
    ['theme', 'lain'],
    ['timestamps', 'clock'],
    ['timestamps', 'age'],
  ])('turns %s to %s', async (key, word) => {
    const session = context();

    await expect(command.run(`${key} ${word}`, session)).resolves.toStrictEqual({ ok: true });
    expect(session.dispatch).toHaveBeenCalledWith({
      type: 'settings',
      settings: { [key]: word },
    });
  });

  it('refuses a word the knob does not list', async () => {
    const session = context();

    await expect(command.run('timestamps never', session)).resolves.toStrictEqual({
      ok: false,
      message: 'timestamps takes age|clock',
    });
    expect(session.dispatch).not.toHaveBeenCalled();
  });
});
