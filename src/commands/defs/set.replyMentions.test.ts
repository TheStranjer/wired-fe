/** Tests for `/set replyMentionsInBody` (WFE-477): the on/off words turn it. */
import { describe, expect, it, vi } from 'vitest';

import { command } from './set';
import { initialAppState } from '../../state/appState';
import { fakeCommandContext } from '../../test/commandContext';

describe('/set replyMentionsInBody', () => {
  it.each([
    ['on', true],
    ['off', false],
  ])('turns %s', async (word, replyMentionsInBody) => {
    const print = vi.fn<(text: string) => void>();
    const context = fakeCommandContext({ state: initialAppState(), print });

    await expect(command.run(`replyMentionsInBody ${word}`, context)).resolves.toStrictEqual({
      ok: true,
    });
    expect(context.dispatch).toHaveBeenCalledWith({
      type: 'settings',
      settings: { replyMentionsInBody },
    });
    expect(print).toHaveBeenCalledWith(`replyMentionsInBody = ${word}`);
  });
});
