/**
 * Tests for `/recipients` (alias `/to`, WFE-478): bare it opens the list of the
 * focused reply composer; `list` prints the recipients ticked or not; `rm` and
 * `add` leave one out and put it back, the author included, by acct or local
 * part; and the definition carries its words and its keys.
 */
import { describe, expect, it } from 'vitest';

import { command } from './recipients';
import { capabilitiesOn } from '../../capabilities/testCapabilities';
import {
  RECIPIENT_ACCTS,
  RECIPIENT_POST,
  addressedAfter,
  afterDispatch,
  dispatched,
  printed,
  replyComposerContext,
} from '../../test/replyRecipients';
import type { CommandContext } from '../types';

/** A session on a server that lists recipients, with a reply composer focused. */
function replying(): CommandContext {
  const capabilities = capabilitiesOn('wired', ['explicitAddressing']);
  return replyComposerContext(capabilities, RECIPIENT_POST);
}

describe('/recipients', () => {
  it('opens the list of the focused reply composer', async () => {
    const context = replying();

    await expect(command.run('', context)).resolves.toStrictEqual({ ok: true });

    expect(dispatched(context)).toStrictEqual([
      { type: 'recipientList', windowId: context.state.windows.activeId, open: true },
    ]);
  });

  it('prints every recipient, ticked or not', async () => {
    const context = replying();
    await command.run('rm bob', context);
    const again = afterDispatch(context);

    await command.run('list', again);

    expect(printed(again)).toStrictEqual([
      '[x] @nine@pleroma.example',
      '[x] @alice@wired.example',
      '[ ] @bob@wired.example',
    ]);
  });

  it('leaves a recipient out and says so', async () => {
    const context = replying();

    await expect(command.run('rm alice@wired.example', context)).resolves.toStrictEqual({
      ok: true,
    });

    expect(addressedAfter(context)).toStrictEqual(['nine@pleroma.example', 'bob@wired.example']);
    expect(printed(context)).toStrictEqual(['No longer addressed to @alice@wired.example']);
  });

  it('leaves the author out too, by its local part and with an @', async () => {
    const context = replying();

    await command.run('remove @nine', context);

    expect(addressedAfter(context)).toStrictEqual(['alice@wired.example', 'bob@wired.example']);
  });

  it('puts a recipient back and says so', async () => {
    const context = replying();
    await command.run('rm bob', context);
    const again = afterDispatch(context);

    await command.run('add bob', again);

    expect(addressedAfter(again)).toStrictEqual(RECIPIENT_ACCTS);
    expect(printed(again)).toStrictEqual(['Addressed to @bob@wired.example']);
  });

  it('is also called /to', () => {
    expect(command.aliases).toStrictEqual(['to']);
  });

  it('has Shift+t in navigation mode and Ctrl+b Shift+t in both modes', () => {
    expect(command.bindings).toStrictEqual([
      { mode: 'insert', chord: 'Ctrl+b Shift+t', args: '' },
      { mode: 'navigation', chord: 'Ctrl+b Shift+t', args: '' },
      { mode: 'navigation', chord: 'Shift+t', args: '' },
    ]);
  });

  it('describes itself', () => {
    expect(command.summary).toBe('Choose who a reply is addressed to');
    expect(command.usage).toBe('/recipients [list | rm <acct> | add <acct>]');
  });
});
