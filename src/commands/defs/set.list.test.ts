/**
 * Tests for the listing of /set: no argument prints one
 * `  key = value  — description` line per setting from SETTING_KEYS, in order;
 * a key prints just its line.
 */
import { describe, expect, it, vi, type Mock } from 'vitest';

import { command } from './set';
import { type AppState, initialAppState } from '../../state/appState';
import { DEFAULT_SETTINGS, type Settings } from '../../state/settings';
import { fakeCommandContext } from '../../test/commandContext';
import type { CommandContext } from '../types';

/** The listing lines as a default session reads them. */
const LINES = [
  '  avatars = on  — Show author avatars on posts',
  '  bodyFont = mono  — The font of post bodies and bios; everything else stays monospace',
  '  clockFormat = 24h  — How timestamps print: 24-hour or 12-hour',
  '  defaultVisibility = public  — The audience new posts aim at by default',
  '  density = cards  — How posts render: as cards or as IRC lines',
  '  effects = off  — The CRT/glitch effects (they never flash)',
  '  expandMedia = off  — Media behind a content warning starts open',
  '  images = on  — Show attachments inline instead of [IMG …] lines',
  '  listenMaxAge = 2d  — The oldest listen a card shows: 30m, 5h or 2d',
  '  listenSources = on  — Show which app a listen was played in',
  '  listens = on  — Show an author’s latest listen on their cards',
  '  openIn = here  — Where new windows open: here, vsplit, split, float or hidden',
  '  replyIn = float  — Where a reply composer opens: here, vsplit, split, float or hidden',
  '  replyMentionsInBody = off  — Write the handles of the people a reply answers into its text, not a recipient list',
  '  theme = wired  — The colors the shell is painted in',
  '  timestamps = age  — What cards show for a post’s time: age or clock',
];

/** A context over a session whose settings are {@link settings}, print recorded. */
function contextWith(settings: Settings = DEFAULT_SETTINGS): {
  readonly context: CommandContext;
  readonly print: Mock<CommandContext['print']>;
} {
  const state: AppState = initialAppState(settings);
  const print: Mock<CommandContext['print']> = vi.fn();
  return { context: fakeCommandContext({ state, print }), print };
}

describe('/set listing', () => {
  it('lists every setting with its value and description when given nothing', async () => {
    const { context, print } = contextWith();

    const outcome = await command.run('', context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(print.mock.calls).toStrictEqual(LINES.map((line) => [line]));
    expect(context.dispatch).not.toHaveBeenCalled();
  });

  it('lists the reader’s own values', async () => {
    const { context, print } = contextWith({
      ...DEFAULT_SETTINGS,
      clockFormat: '12h',
      effects: true,
      theme: 'lain',
    });

    await command.run('', context);

    expect(print.mock.calls).toStrictEqual([
      [LINES[0]],
      [LINES[1]],
      ['  clockFormat = 12h  — How timestamps print: 24-hour or 12-hour'],
      [LINES[3]],
      [LINES[4]],
      ['  effects = on  — The CRT/glitch effects (they never flash)'],
      [LINES[6]],
      [LINES[7]],
      [LINES[8]],
      [LINES[9]],
      [LINES[10]],
      [LINES[11]],
      [LINES[12]],
      [LINES[13]],
      ['  theme = lain  — The colors the shell is painted in'],
      [LINES[15]],
    ]);
  });

  it('prints the one line of a named setting', async () => {
    const { context, print } = contextWith();

    const outcome = await command.run('defaultVisibility', context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(print).toHaveBeenCalledTimes(1);
    expect(print).toHaveBeenCalledWith(LINES[3]);
    expect(context.dispatch).not.toHaveBeenCalled();
  });
});
