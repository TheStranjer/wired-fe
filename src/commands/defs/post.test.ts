/**
 * Tests for /post and the `--at` it shares with /compose: an absolute time,
 * `+2h`, `+30m`, `+1d` and an invalid value, at either end of the arguments.
 */
import { describe, expect, it, vi } from 'vitest';

import { command } from './post';
import { fakeAttachments, fakeCommandContext } from '../../test/commandContext';
import { SCHEDULE_NOW } from '../../test/scheduled';
import type { CommandContext, CommandOutcome } from '../types';

/** Run /post with {@link args}, answering what it posted and how it went. */
async function run(args: string, extra: Partial<CommandContext> = {}) {
  const post = vi.fn<CommandContext['post']>().mockResolvedValue(null);
  const context = fakeCommandContext({ post, now: () => SCHEDULE_NOW, ...extra });
  const outcome: CommandOutcome = await command.run(args, context);
  return { outcome, post };
}

/** The ISO time of a local one on 5 December 2026 plus days. */
function iso(hour: number, minute: number, day = 5): string {
  return new Date(2026, 11, day, hour, minute).toISOString();
}

describe('/post', () => {
  it('declares its name, grammar and summary', () => {
    expect(command.name).toBe('post');
    expect(command.usage).toBe('/post [--at <time>] [--lang <code>] <text>');
    expect(command.summary).toBe('Post, now or at a later time');
  });

  it('posts the text through the focused window', async () => {
    const { post } = await run('hello world');

    expect(post).toHaveBeenCalledWith({ text: 'hello world' });
  });

  it.each([
    ['--at "2026-12-05 10:00" hi', iso(10, 0)],
    ['--at 2026-12-05 10:00 hi', iso(10, 0)],
    ['--at +2h hi', iso(11, 0)],
    ['--at +30m hi', iso(9, 30)],
    ['hi --at +1d', iso(9, 0, 6)],
  ])('schedules %j', async (args, scheduledAt) => {
    const { post } = await run(args);

    expect(post).toHaveBeenCalledWith({ text: 'hi', scheduledAt });
  });

  it('names the language of the post', async () => {
    const { post } = await run('hallo --lang de');

    expect(post).toHaveBeenCalledWith({ text: 'hallo', language: 'de' });
  });

  it.each(['--at later hi', 'hi --at', '--at +1m hi'])('refuses %j unsent', async (args) => {
    const { outcome, post } = await run(args);

    expect(outcome.ok).toBe(false);
    expect(post).not.toHaveBeenCalled();
  });

  it('wants text, unless media are pending', async () => {
    const empty = await run('--at +2h');
    const media = await run('', { attachments: fakeAttachments({ pending: ['m1'] }) });

    expect(empty.outcome).toStrictEqual({
      ok: false,
      message: 'Usage: /post [--at <time>] [--lang <code>] <text>',
    });
    expect(media.post).toHaveBeenCalledWith({ text: '' });
  });

  it('fails with the refusal of the post', async () => {
    const post = vi.fn<CommandContext['post']>().mockResolvedValue('no');

    const { outcome } = await run('hi', { post });

    expect(outcome).toStrictEqual({ ok: false, message: 'no' });
  });
});
