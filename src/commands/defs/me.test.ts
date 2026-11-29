/**
 * Tests for `/me` (decision 6, WFE-371): it posts its text as an action draft
 * through the active window, only when that is a room window; elsewhere and
 * without text it says what is wrong; a refusal of the post is its failure; and
 * it exists only for an account whose instance has the `matrix` capability.
 */
import { describe, expect, it, vi } from 'vitest';

import { command } from './me';
import { initialAppState } from '../../state/appState';
import { fakeCommandContext } from '../../test/commandContext';
import { roomDesk, roomSync } from '../../test/roomWindow';
import { availableCommands } from '../available';
import type { CommandContext, PostAnswer } from '../types';

/** A context whose active window is the room window, posting into {@link post}. */
function inRoom(post: CommandContext['post']): CommandContext {
  return fakeCommandContext({ windows: roomDesk(roomSync({})).windows, post });
}

describe('/me', () => {
  it('posts the text as an action through the active room window', async () => {
    const post = vi.fn<CommandContext['post']>().mockResolvedValue(null);

    const outcome = await command.run('  waves hello  ', inRoom(post));

    expect(outcome).toStrictEqual({ ok: true });
    expect(post).toHaveBeenCalledExactlyOnceWith({ text: 'waves hello', emote: true });
  });

  it('fails with the refusal of the post', async () => {
    const answer: PostAnswer = "Encryption isn't ready";
    const post = vi.fn<CommandContext['post']>().mockResolvedValue(answer);

    await expect(command.run('waves', inRoom(post))).resolves.toStrictEqual({
      ok: false,
      message: answer,
    });
  });

  it('prints the usage when there is no text', async () => {
    const post = vi.fn<CommandContext['post']>();

    await expect(command.run('   ', inRoom(post))).resolves.toStrictEqual({
      ok: false,
      message: 'Usage: /me <text>',
    });
    expect(post).not.toHaveBeenCalled();
  });

  it('works in a room window only', async () => {
    const post = vi.fn<CommandContext['post']>();
    const context = fakeCommandContext({ windows: initialAppState().windows, post });

    await expect(command.run('waves', context)).resolves.toStrictEqual({
      ok: false,
      message: '/me works in a Matrix room window',
    });
    expect(post).not.toHaveBeenCalled();
  });

  it('exists only where the instance serves Matrix', () => {
    const registry = { commands: [command], byName: new Map([['me', command]]) };

    const without = availableCommands(registry, { signedIn: true, capabilities: null });

    expect(without.commands).toStrictEqual([]);
    expect(without.hidden?.get('me')).toBe(command);
  });
});

describe('the /me definition', () => {
  it('words its usage and summary from the catalog', () => {
    expect(command.usage).toBe('/me <text>');
    expect(command.summary).toBe('Send an action message to the Matrix room');
  });
});
