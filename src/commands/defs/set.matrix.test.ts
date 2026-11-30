/**
 * Tests for `/set matrixShareActivity` (WFE-378) and `/set matrixShields`
 * (WFE-401): each is listed with its
 * default (on), takes the boolean words, dispatches the settings patch and
 * prints `matrixShareActivity = <word>` back, and refuses any other word.
 */
import { describe, expect, it, vi, type Mock } from 'vitest';

import { command } from './set';
import { type AppState, initialAppState } from '../../state/appState';
import { DEFAULT_SETTINGS, type Settings } from '../../state/settings';
import { fakeCommandContext } from '../../test/commandContext';
import type { CommandContext } from '../types';

/** A context over a session whose settings are {@link settings}, print recorded. */
function contextWith(settings: Settings = DEFAULT_SETTINGS): {
  readonly context: CommandContext;
  readonly print: Mock<CommandContext['print']>;
} {
  const state: AppState = initialAppState(settings);
  const print: Mock<CommandContext['print']> = vi.fn();
  return { context: fakeCommandContext({ state, print }), print };
}

describe('/set matrixPrivateReceipts', () => {
  it('is off by default and turns on, dispatching the patch', async () => {
    const { context, print } = contextWith();

    await command.run('matrixPrivateReceipts', context);
    await command.run('matrixPrivateReceipts on', context);

    expect(print).toHaveBeenCalledWith(
      "  matrixPrivateReceipts = off  — Send Matrix read receipts privately, so others can't see what you read",
    );
    expect(context.dispatch).toHaveBeenCalledWith({
      type: 'settings',
      settings: { matrixPrivateReceipts: true },
    });
    expect(print).toHaveBeenCalledWith('matrixPrivateReceipts = on');
  });
});

describe('/set matrixShareActivity', () => {
  it('prints the knob’s one line, on by default', async () => {
    const { context, print } = contextWith();

    const outcome = await command.run('matrixShareActivity', context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(print).toHaveBeenCalledWith(
      '  matrixShareActivity = on  — Tell Matrix servers when you are online or away',
    );
    expect(context.dispatch).not.toHaveBeenCalled();
  });

  it.each([
    ['off', false],
    ['no', false],
    ['on', true],
  ])('sets %s, dispatches the patch and prints it back', async (word, value) => {
    const { context, print } = contextWith();

    const outcome = await command.run(`matrixShareActivity ${word}`, context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(context.dispatch).toHaveBeenCalledWith({
      type: 'settings',
      settings: { matrixShareActivity: value },
    });
    expect(print).toHaveBeenCalledWith(`matrixShareActivity = ${value ? 'on' : 'off'}`);
  });

  it('refuses a word it does not take, changing nothing', async () => {
    const { context } = contextWith();

    const outcome = await command.run('matrixShareActivity maybe', context);

    expect(outcome).toStrictEqual({
      ok: false,
      message: 'matrixShareActivity takes on|off|true|false|yes|no',
    });
    expect(context.dispatch).not.toHaveBeenCalled();
  });
});

describe('/set matrixSendTyping', () => {
  it('prints the knob’s one line, on by default', async () => {
    const { context, print } = contextWith();

    await command.run('matrixSendTyping', context);

    expect(print).toHaveBeenCalledWith(
      '  matrixSendTyping = on  — Tell Matrix rooms when you are typing',
    );
  });

  it('turns off, dispatching the patch and printing it back', async () => {
    const { context, print } = contextWith();

    const outcome = await command.run('matrixSendTyping off', context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(context.dispatch).toHaveBeenCalledWith({
      type: 'settings',
      settings: { matrixSendTyping: false },
    });
    expect(print).toHaveBeenCalledWith('matrixSendTyping = off');
  });
});

describe('/set matrixShields', () => {
  it('prints the knob’s one line, on by default', async () => {
    const { context, print } = contextWith();

    await command.run('matrixShields', context);

    expect(print).toHaveBeenCalledWith(
      '  matrixShields = on  — Show grey shields on Matrix messages (red shields always show)',
    );
  });

  it('turns off, dispatching the patch and printing it back', async () => {
    const { context, print } = contextWith();

    const outcome = await command.run('matrixShields off', context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(context.dispatch).toHaveBeenCalledWith({
      type: 'settings',
      settings: { matrixShields: false },
    });
    expect(print).toHaveBeenCalledWith('matrixShields = off');
  });
});
