/**
 * Tests for `/who`: each list word, a label and the selection, a boost's
 * original, `--in`, stepping inside an engagement window and the refusals.
 * `/as` is in who.as.test.ts, the hotkey in src/keys/keymap.who.test.ts.
 */
import { describe, expect, it } from 'vitest';

import { command } from './who';
import { LAIN_KEY, opening, reacting } from './whoHarness';
import { engagementWindowOpen } from '../../state/engagementWindow';
import { appReducer } from '../../state/reducer';
import { bufferFor } from '../../state/selectors';
import { status } from '../../test/fixtures';
import { FOREIGN_WIRE, homeContext } from '../../test/homeWindow';
import { EMPTY_LABEL_BOOK } from '../../windows/labels';
import type { CommandContext } from '../types';

const POST = status('p');

/** The context whose active window is an engagement window on favourites. */
function inEngagement(): CommandContext {
  const context = homeContext([POST]);
  const subject = { statusId: 'p', accountKey: LAIN_KEY, label: 'a0', acct: 'lain' };
  const action = engagementWindowOpen(subject, 'favourites');
  const state = appReducer(context.state, { type: 'windows', action });
  return { ...context, state, windows: state.windows };
}

describe('/who', () => {
  it.each([
    ['a0', 'favourites'],
    ['a0 favs', 'favourites'],
    ['a0 BOOSTS', 'boosts'],
    ['a0 reactions', 'reactions'],
  ] as const)('opens the list `/who %s` asks for', async (args, tab) => {
    const context = reacting(homeContext([POST]));

    await expect(command.run(args, context)).resolves.toStrictEqual({ ok: true });

    expect(context.dispatchWindows).toHaveBeenCalledExactlyOnceWith(opening(tab));
  });

  it('asks about the selected post without a label', async () => {
    const context = homeContext([POST], 'p');

    await command.run('boosts', context);

    expect(context.dispatchWindows).toHaveBeenCalledExactlyOnceWith(opening('boosts'));
  });

  it('asks about the original of a boost', async () => {
    const reblog = { ...status('original'), account: FOREIGN_WIRE };
    const context = homeContext([status('b', { reblog })]);

    await command.run('a0', context);

    expect(context.dispatchWindows).toHaveBeenCalledExactlyOnceWith(
      opening('favourites', 'original'),
    );
  });

  it('names the post by its author when it has no label', async () => {
    const context = homeContext([POST], 'p');
    const buffers = new Map(context.state.buffers);
    const home = context.state.windows.activeId;
    buffers.set(home, { ...bufferFor(context.state, home), labels: EMPTY_LABEL_BOOK });

    await command.run('', { ...context, state: { ...context.state, buffers } });

    expect(context.dispatchWindows).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ title: 'who · post by @lain@wired.example' }),
    );
  });

  it('is placed by --in', async () => {
    const context = homeContext([POST]);

    await command.run('a0 --in float', context);

    expect(context.dispatch).toHaveBeenCalledExactlyOnceWith({
      type: 'openPlaced',
      action: opening('favourites'),
      placement: 'float',
    });
  });

  it('refuses a word that names no list', async () => {
    const context = homeContext([POST]);

    const outcome = await command.run('a0 likes', context);

    expect(outcome).toStrictEqual({
      ok: false,
      message: 'Usage: /who [label] [favs|boosts|reactions]',
    });
  });

  it('refuses a label no post has', async () => {
    const context = homeContext([POST]);

    const outcome = await command.run('z9', context);

    expect(outcome.ok).toBe(false);
    expect(context.dispatchWindows).not.toHaveBeenCalled();
  });

  it('refuses reactions where the backend has none', async () => {
    const context = homeContext([POST]);

    const outcome = await command.run('a0 reactions', context);

    expect(outcome.ok).toBe(false);
    expect(context.dispatchWindows).not.toHaveBeenCalled();
  });

  it('moves an engagement window to the list typed in it', async () => {
    const context = inEngagement();

    await expect(command.run('boosts', context)).resolves.toStrictEqual({ ok: true });

    expect(context.dispatchWindows).toHaveBeenCalledWith(opening('boosts'));
    expect(context.dispatchWindows).toHaveBeenCalledTimes(3);
  });

  it('refuses to move to reactions where the backend has none', async () => {
    const context = inEngagement();

    const outcome = await command.run('reactions', context);

    expect(outcome.ok).toBe(false);
    expect(context.dispatchWindows).not.toHaveBeenCalled();
  });

  it('resolves a label typed in an engagement window as anywhere else', async () => {
    const context = inEngagement();

    const outcome = await command.run('a0', context);

    expect(outcome.ok).toBe(false);
  });

  it('declares its grammar', () => {
    expect(command.usage).toBe('/who [label] [favs|boosts|reactions]');
    expect(command.summary).toBe('See who favourited, boosted or reacted to a post');
  });
});
